import { CloudCryptoError, open, parseEnvelope, seal, type Envelope } from '../cloud/crypto.ts';
import { debounce } from '../cloud/debounce.ts';
import { hobopassKey } from '../cloud/hobopassKey.ts';
import { signInUrl, signOutUrl } from '../cloud/signInUrl.ts';
import type { Backup } from '../model/types.ts';
import { readMeta, writeMeta } from '../storage/db.ts';
import { app } from './app.svelte.ts';

export type CloudFailure =
	'failed' | 'none' | 'cancelled' | 'locked' | 'signedOut' | 'tooBig' | 'exists';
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
	hobopass: boolean;
}

const UPLOAD_WAIT_MS = 3000;
const BACKUP_URL = '/api/backup';

function leaveToSignIn(): CloudError {
	window.location.assign(signInUrl(window.location.href));
	return new CloudError('signedOut');
}

async function ceremonyKey(): Promise<CryptoKey | null> {
	try {
		return await hobopassKey(navigator.credentials);
	} catch (e) {
		const cancelled =
			e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError');
		throw new CloudError(cancelled ? 'cancelled' : 'failed');
	}
}

interface Opened {
	plain: string;
	key: CryptoKey | null;
}

async function openWithAny(
	envelope: Envelope,
	keys: ReadonlyArray<CryptoKey | null>
): Promise<Opened> {
	if (!envelope.encrypted) return { plain: await open(envelope, null), key: null };
	let failure: unknown = new CloudCryptoError('missing key');
	for (const key of keys) {
		if (!key) continue;
		try {
			return { plain: await open(envelope, key), key };
		} catch (e) {
			failure = e;
		}
	}
	throw failure;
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
	#hobopass = false;
	#candidate: { key: CryptoKey | null; hobopass: boolean; at: string | null } | null = null;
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
		this.#hobopass = row?.hobopass === true;
		this.error = null;
		app.onFinish = () => this.#queued();
	}

	async #persist(): Promise<void> {
		const row: CloudRow = {
			enabled: this.enabled,
			encrypted: this.encrypted,
			lastBackupAt: this.lastBackupAt,
			key: this.#key,
			hobopass: this.#hobopass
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

	#sync(interactive: boolean): Promise<void> {
		if (this.#running) {
			this.#rerun = true;
			return this.#running;
		}
		const loop = async () => {
			do {
				this.#rerun = false;
				await this.#upload(interactive);
			} while (this.#rerun);
		};
		this.#running = loop().finally(() => (this.#running = null));
		return this.#running;
	}

	async #upload(interactive: boolean): Promise<void> {
		if (!this.enabled) return;
		if (this.encrypted && !this.#key) throw new CloudError('failed');
		const upgrade = this.encrypted && !this.#hobopass && interactive ? await ceremonyKey() : null;
		const key = upgrade ?? this.#key;
		const sentAt = new Date();
		const envelope = await seal(JSON.stringify(app.backup(sentAt)), this.encrypted ? key : null);
		const body = JSON.stringify(envelope);
		const res = await request('PUT', body);
		if (res?.status === 401) throw interactive ? leaveToSignIn() : new CloudError('signedOut');
		if (res?.status === 413) throw new CloudError('tooBig');
		if (!res?.ok) throw new CloudError('failed');
		if (upgrade) {
			this.#key = upgrade;
			this.#hobopass = true;
		}
		this.lastBackupAt = sentAt.toISOString();
		await this.#persist();
	}

	turnOn(): Promise<unknown> {
		return this.#perform('on', async () => {
			const existing = await request('GET');
			if (existing?.status === 401) throw leaveToSignIn();
			if (existing?.ok) throw new CloudError('exists');
			if (existing?.status !== 404) throw new CloudError('failed');
			const key = await ceremonyKey();
			this.#key = key;
			this.#hobopass = key !== null;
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
			const res = await request('GET');
			if (res?.status === 401) throw leaveToSignIn();
			if (res?.status === 404) throw new CloudError('none');
			if (!res?.ok) throw new CloudError('failed');
			const text = await res.text();
			let envelope: Envelope;
			try {
				envelope = parseEnvelope(text);
			} catch {
				throw new CloudError('failed');
			}
			const fresh = await ceremonyKey();
			let opened: Opened;
			try {
				opened = await openWithAny(envelope, [fresh, this.#key]);
			} catch (e) {
				throw new CloudError(e instanceof CloudCryptoError ? 'locked' : 'failed');
			}
			let backup: Backup;
			try {
				backup = app.parseImport(opened.plain);
			} catch {
				throw new CloudError('failed');
			}
			this.#candidate = {
				key: fresh ?? opened.key,
				hobopass: fresh !== null || (opened.key !== null && this.#hobopass),
				at: res.headers.get('x-backup-updated-at')
			};
			return backup;
		});
	}

	async adoptRestore(): Promise<void> {
		const candidate = this.#candidate;
		if (!candidate) return;
		this.#candidate = null;
		this.#key = candidate.key;
		this.#hobopass = candidate.hobopass;
		this.encrypted = candidate.key !== null;
		this.lastBackupAt = candidate.at;
		this.enabled = true;
		await this.#persist();
	}

	signOut(): void {
		window.location.assign(signOutUrl(window.location.href));
	}

	turnOff(): Promise<unknown> {
		return this.#perform('off', async () => {
			const res = await request('DELETE');
			if (res?.status === 401) throw leaveToSignIn();
			if (!res?.ok) throw new CloudError('failed');
			this.#queued.cancel();
			this.enabled = false;
			this.encrypted = false;
			this.lastBackupAt = null;
			this.#key = null;
			this.#hobopass = false;
			await this.#persist();
		});
	}
}

export const cloud = new CloudState();
