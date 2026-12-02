import {
	CloudCryptoError,
	deriveKey,
	open,
	parseEnvelope,
	prfSalt,
	seal,
	type Envelope
} from '../cloud/crypto.ts';
import { debounce } from '../cloud/debounce.ts';
import type { Backup } from '../model/types.ts';
import { readMeta, writeMeta } from '../storage/db.ts';
import { app } from './app.svelte.ts';

export type CloudFailure = 'failed' | 'none' | 'cancelled' | 'locked' | 'signedOut' | 'tooBig';
type Busy = 'on' | 'restore' | 'backup' | 'off';

export class CloudError extends Error {
	constructor(readonly failure: CloudFailure) {
		super(failure);
	}
}

const failureOf = (e: unknown): CloudFailure => (e instanceof CloudError ? e.failure : 'failed');

interface CloudRow {
	enabled: boolean;
	encrypted: boolean;
	lastBackupAt: string | null;
	key: CryptoKey | null;
}

const UPLOAD_WAIT_MS = 3000;
const BACKUP_URL = '/api/backup';

async function makeClient() {
	const [{ createAuthClient }, { passkeyClient }] = await Promise.all([
		import('better-auth/client'),
		import('@better-auth/passkey/client')
	]);
	return createAuthClient({ plugins: [passkeyClient()] });
}

type Client = Awaited<ReturnType<typeof makeClient>>;
type Extensions = NonNullable<
	NonNullable<Parameters<Client['signIn']['passkey']>[0]>['extensions']
>;
type AuthFailure = { code?: string };

let client: ReturnType<typeof makeClient> | null = null;
const getClient = () => (client ??= makeClient());

const registerExtensions = (): Extensions => ({ prf: {} }) as unknown as Extensions;

async function signInExtensions(): Promise<Extensions> {
	return { prf: { eval: { first: await prfSalt() } } } as unknown as Extensions;
}

function prfOutput(result: object): ArrayBuffer | null {
	if (!('webauthn' in result)) return null;
	const webauthn = result.webauthn as {
		clientExtensionResults?: { prf?: { results?: { first?: ArrayBuffer } } };
	};
	return webauthn.clientExtensionResults?.prf?.results?.first ?? null;
}

function authFailure(error: AuthFailure): CloudError {
	const code = error.code ?? '';
	return new CloudError(
		code === 'AUTH_CANCELLED' || code.startsWith('ERROR_') ? 'cancelled' : 'failed'
	);
}

function request(method: 'PUT' | 'GET' | 'DELETE', body?: string): Promise<Response | null> {
	return fetch(BACKUP_URL, {
		method,
		body,
		headers: body ? { 'content-type': 'application/json' } : undefined,
		credentials: 'same-origin'
	}).catch(() => null);
}

class CloudState {
	available = $state(false);
	enabled = $state(false);
	encrypted = $state(false);
	lastBackupAt = $state<string | null>(null);
	busy = $state<Busy | null>(null);
	error = $state<CloudFailure | null>(null);

	#key: CryptoKey | null = null;
	#candidate: { key: CryptoKey | null; at: string | null } | null = null;
	#running: Promise<void> | null = null;
	#rerun = false;

	#queued = debounce(() => {
		if (!this.enabled) return;
		this.#sync(false).then(
			() => (this.error = null),
			(e: unknown) => (this.error = failureOf(e))
		);
	}, UPLOAD_WAIT_MS);

	async load(): Promise<void> {
		this.available = typeof window !== 'undefined' && !!window.PublicKeyCredential;
		const row = await readMeta<Partial<CloudRow> | null>(app.db, 'cloud', null);
		this.enabled = row?.enabled === true;
		this.encrypted = row?.encrypted === true;
		this.lastBackupAt = row?.lastBackupAt ?? null;
		this.#key = row?.key ?? null;
		this.error = null;
		app.onFinish = () => this.#queued();
	}

	async #persist(): Promise<void> {
		const row: CloudRow = {
			enabled: this.enabled,
			encrypted: this.encrypted,
			lastBackupAt: this.lastBackupAt,
			key: this.#key
		};
		await writeMeta(app.db, 'cloud', row);
	}

	async #perform<T>(busy: Busy, task: () => Promise<T>): Promise<T | null> {
		if (this.busy) return null;
		this.busy = busy;
		this.error = null;
		try {
			return await task();
		} catch (e) {
			this.error = failureOf(e);
			return null;
		} finally {
			this.busy = null;
		}
	}

	async #signIn(): Promise<CryptoKey | null> {
		const result = await (
			await getClient()
		).signIn.passkey({ extensions: await signInExtensions(), returnWebAuthnResponse: true });
		if (result.error) throw authFailure(result.error as AuthFailure);
		const output = prfOutput(result);
		return output ? deriveKey(output) : null;
	}

	#sync(allowSignIn: boolean): Promise<void> {
		if (this.#running) {
			this.#rerun = true;
			return this.#running;
		}
		const loop = async () => {
			do {
				this.#rerun = false;
				await this.#upload(allowSignIn);
			} while (this.#rerun);
		};
		this.#running = loop().finally(() => (this.#running = null));
		return this.#running;
	}

	async #upload(allowSignIn: boolean): Promise<void> {
		if (!this.enabled) return;
		if (this.encrypted && !this.#key) throw new CloudError('failed');
		const sentAt = new Date();
		const envelope = await seal(
			JSON.stringify(app.backup(sentAt)),
			this.encrypted ? this.#key : null
		);
		const body = JSON.stringify(envelope);
		let res = await request('PUT', body);
		if (res?.status === 401 && allowSignIn) {
			await this.#signIn();
			res = await request('PUT', body);
		}
		if (res?.status === 401) throw new CloudError('signedOut');
		if (res?.status === 413) throw new CloudError('tooBig');
		if (!res?.ok) throw new CloudError('failed');
		this.lastBackupAt = sentAt.toISOString();
		await this.#persist();
	}

	turnOn(): Promise<unknown> {
		return this.#perform('on', async () => {
			const created = await (
				await getClient()
			).passkey.addPasskey({ createSession: true, extensions: registerExtensions() });
			if (created.error) throw authFailure(created.error as AuthFailure);
			let key: CryptoKey | null;
			try {
				key = await this.#signIn();
			} catch (e) {
				await request('DELETE');
				throw e;
			}
			this.#key = key;
			this.encrypted = key !== null;
			this.enabled = true;
			this.lastBackupAt = null;
			await this.#persist();
			await this.#sync(false);
		});
	}

	backUpNow(): Promise<unknown> {
		return this.#perform('backup', () => this.#sync(true));
	}

	restore(): Promise<Backup | null> {
		return this.#perform('restore', async () => {
			const key = await this.#signIn();
			const res = await request('GET');
			if (res?.status === 404) throw new CloudError('none');
			if (!res?.ok) throw new CloudError('failed');
			const text = await res.text();
			let envelope: Envelope;
			try {
				envelope = parseEnvelope(text);
			} catch {
				throw new CloudError('failed');
			}
			let plain: string;
			try {
				plain = await open(envelope, key);
			} catch (e) {
				throw new CloudError(e instanceof CloudCryptoError ? 'locked' : 'failed');
			}
			let backup: Backup;
			try {
				backup = app.parseImport(plain);
			} catch {
				throw new CloudError('failed');
			}
			this.#candidate = { key, at: res.headers.get('x-backup-updated-at') };
			return backup;
		});
	}

	async adoptRestore(): Promise<void> {
		const candidate = this.#candidate;
		if (!candidate) return;
		this.#candidate = null;
		this.#key = candidate.key;
		this.encrypted = candidate.key !== null;
		this.lastBackupAt = candidate.at;
		this.enabled = true;
		await this.#persist();
	}

	turnOff(): Promise<unknown> {
		return this.#perform('off', async () => {
			let res = await request('DELETE');
			if (res?.status === 401) {
				await this.#signIn();
				res = await request('DELETE');
			}
			if (res?.status === 401) throw new CloudError('signedOut');
			if (!res?.ok) throw new CloudError('failed');
			this.#queued.cancel();
			this.enabled = false;
			this.encrypted = false;
			this.lastBackupAt = null;
			this.#key = null;
			await this.#persist();
		});
	}
}

export const cloud = new CloudState();
