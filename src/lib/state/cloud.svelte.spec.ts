import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deriveKey, open, parseEnvelope, seal } from '../cloud/crypto.ts';
import type { Session } from '../model/types.ts';
import { readMeta, writeMeta } from '../storage/db.ts';
import { app } from './app.svelte.ts';
import { cloud } from './cloud.svelte.ts';

const finished = (id: string): Session =>
	({
		id,
		routineId: 'r',
		routineName: 'Demo Day',
		color: '#5FD3A8',
		date: '2026-03-02',
		startedAt: '2026-03-02T10:00:00.000Z',
		finishedAt: null,
		restEndsAt: null,
		cards: []
	}) as unknown as Session;

interface Call {
	method: string;
	body: string | undefined;
}

async function afterDebounce() {
	const before = cloud.lastBackupAt;
	await vi.advanceTimersByTimeAsync(4000);
	for (let i = 0; i < 5000; i++) {
		if (cloud.error !== null || cloud.lastBackupAt !== before) return;
		await new Promise((done) => setImmediate(done));
	}
	throw new Error('the upload never settled');
}

let calls: Call[];
let reply: () => Response;
let askPasskey: ReturnType<typeof vi.fn>;

const NEW_PRF = new Uint8Array(32).fill(5);
const OLD_PRF = new Uint8Array(32).fill(3);
const withPrf = { prf: { results: { first: NEW_PRF } } };

function passkeyAnswers(results: object | Error) {
	askPasskey = vi.fn(() =>
		results instanceof Error
			? Promise.reject(results)
			: Promise.resolve({ getClientExtensionResults: () => results })
	);
	vi.stubGlobal('navigator', { credentials: { get: askPasskey } });
}

const lastBody = () => calls.filter((c) => c.method === 'PUT').at(-1)?.body ?? '';

async function enable(encrypted: boolean) {
	const key = encrypted ? await deriveKey(OLD_PRF) : null;
	await writeMeta(app.db, 'cloud', { enabled: true, encrypted, lastBackupAt: null, key });
	await cloud.load();
	return key;
}

beforeEach(async () => {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	calls = [];
	reply = () => new Response('{}', { status: 200 });
	vi.stubGlobal(
		'fetch',
		vi.fn((url: string, init: RequestInit) => {
			calls.push({ method: init.method ?? 'GET', body: init.body as string | undefined });
			return Promise.resolve(reply());
		})
	);
	passkeyAnswers(withPrf);
	await app.db.meta.clear();
	await cloud.load();
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('automatic upload', () => {
	it('stays quiet when backup is off', async () => {
		app.finishSession(finished('a'));
		await vi.advanceTimersByTimeAsync(10_000);
		expect(calls).toEqual([]);
	});

	it('uploads once for a burst of finished workouts, encrypted', async () => {
		const key = await enable(true);
		app.finishSession(finished('a'));
		app.finishSession(finished('b'));
		app.finishSession(finished('c'));
		await vi.advanceTimersByTimeAsync(2000);
		expect(calls).toEqual([]);
		await afterDebounce();
		expect(calls.map((c) => c.method)).toEqual(['PUT']);
		const envelope = parseEnvelope(calls[0].body ?? '');
		expect(envelope.encrypted).toBe(true);
		expect(await open(envelope, key)).toContain('"app":"brute"');
		expect(calls[0].body).not.toContain('Demo Day');
		expect(cloud.lastBackupAt).not.toBeNull();
	});

	it('sends the plain format when the phone cannot encrypt', async () => {
		await enable(false);
		app.finishSession(finished('a'));
		await afterDebounce();
		const envelope = parseEnvelope(calls[0].body ?? '');
		expect(envelope.encrypted).toBe(false);
		expect(await open(envelope, null)).toContain('"app":"brute"');
	});

	it('records a failed upload instead of throwing into the workout flow', async () => {
		await enable(true);
		reply = () => new Response('{}', { status: 500 });
		expect(() => app.finishSession(finished('a'))).not.toThrow();
		await afterDebounce();
		expect(cloud.error).toBe('failed');
		expect(cloud.lastBackupAt).toBeNull();
	});

	it('records a too big backup with its own error', async () => {
		await enable(true);
		reply = () => new Response('{}', { status: 413 });
		app.finishSession(finished('a'));
		await afterDebounce();
		expect(cloud.error).toBe('tooBig');
	});

	it('records an expired sign-in without prompting', async () => {
		await enable(true);
		reply = () => new Response('{}', { status: 401 });
		app.finishSession(finished('a'));
		await afterDebounce();
		expect(cloud.error).toBe('signedOut');
	});

	it('never uploads an encrypted backup in the clear when the key is missing', async () => {
		await writeMeta(app.db, 'cloud', {
			enabled: true,
			encrypted: true,
			lastBackupAt: null,
			key: null
		});
		await cloud.load();
		app.finishSession(finished('a'));
		await afterDebounce();
		expect(calls).toEqual([]);
		expect(cloud.error).toBe('failed');
	});
});

describe('signing in through the shared server', () => {
	let assigned: string[];

	beforeEach(() => {
		assigned = [];
		vi.stubGlobal('window', {
			location: {
				href: 'https://brute.hoboware.dev/app/',
				assign: (url: string) => assigned.push(url)
			}
		});
	});

	const signInPage = () =>
		`https://auth.hoboware.dev/?return_to=${encodeURIComponent('https://brute.hoboware.dev/app/')}`;

	it('sends a signed-out phone to the sign-in page when turning backup on', async () => {
		reply = () => new Response('{}', { status: 401 });
		await cloud.turnOn();
		expect(assigned).toEqual([signInPage()]);
		expect(cloud.enabled).toBe(false);
		expect(calls.map((c) => c.method)).toEqual(['GET']);
	});

	it('sends the phone to the sign-out page and keeps the local backup settings', async () => {
		await enable(true);
		cloud.signOut();
		expect(assigned).toEqual([
			`https://auth.hoboware.dev/sign-out?return_to=${encodeURIComponent('https://brute.hoboware.dev/app/')}`
		]);
		expect(cloud.enabled).toBe(true);
		expect(calls).toEqual([]);
	});

	it('turns backup on and uploads when the account has no backup yet', async () => {
		reply = () =>
			calls.length === 1
				? new Response('{}', { status: 404 })
				: new Response('{}', { status: 200 });
		await cloud.turnOn();
		expect(assigned).toEqual([]);
		expect(cloud.enabled).toBe(true);
		expect(calls.map((c) => c.method)).toEqual(['GET', 'PUT']);
		expect(cloud.lastBackupAt).not.toBeNull();
	});

	it('refuses to turn backup on over a backup the account already has', async () => {
		reply = () => new Response('{}', { status: 200 });
		await cloud.turnOn();
		expect(cloud.error).toBe('exists');
		expect(cloud.enabled).toBe(false);
		expect(askPasskey).not.toHaveBeenCalled();
		expect(calls.map((c) => c.method)).toEqual(['GET']);
	});

	it('sends an expired session to the sign-in page on Back up now, Restore and Turn off', async () => {
		await enable(true);
		reply = () => new Response('{}', { status: 401 });
		await cloud.backUpNow();
		await cloud.restore();
		await cloud.turnOff();
		expect(assigned).toEqual([signInPage(), signInPage(), signInPage()]);
		expect(cloud.enabled).toBe(true);
	});
});

describe('the key from the shared passkey', () => {
	const turnOnFresh = async () => {
		reply = () => new Response('{}', { status: calls.some((c) => c.method === 'PUT') ? 200 : 404 });
		await cloud.turnOn();
	};

	it('seals the first backup with the PRF key when the passkey has PRF', async () => {
		await turnOnFresh();
		expect(cloud.encrypted).toBe(true);
		const envelope = parseEnvelope(lastBody());
		expect(envelope.encrypted).toBe(true);
		expect(await open(envelope, await deriveKey(NEW_PRF))).toContain('"app":"brute"');
		expect(lastBody()).not.toContain('Demo Day');
	});

	it('sends the plain format when the passkey has no PRF', async () => {
		passkeyAnswers({});
		await turnOnFresh();
		expect(cloud.enabled).toBe(true);
		expect(cloud.encrypted).toBe(false);
		const envelope = parseEnvelope(lastBody());
		expect(envelope.encrypted).toBe(false);
		expect(await open(envelope, null)).toContain('"app":"brute"');
	});

	it('does not turn backup on when the prompt is cancelled', async () => {
		passkeyAnswers(new DOMException('no', 'NotAllowedError'));
		reply = () => new Response('{}', { status: 404 });
		await cloud.turnOn();
		expect(cloud.error).toBe('cancelled');
		expect(cloud.enabled).toBe(false);
		expect(calls.map((c) => c.method)).toEqual(['GET']);
	});

	it('re-seals with the new key on Back up now and drops the old key', async () => {
		await enable(true);
		await cloud.backUpNow();
		expect(askPasskey).toHaveBeenCalledOnce();
		const envelope = parseEnvelope(lastBody());
		expect(await open(envelope, await deriveKey(NEW_PRF))).toContain('"app":"brute"');
		await expect(open(envelope, await deriveKey(OLD_PRF))).rejects.toThrow();
		const row = await readMeta<{ hobopass: boolean }>(app.db, 'cloud', { hobopass: false });
		expect(row.hobopass).toBe(true);
		await cloud.backUpNow();
		expect(askPasskey).toHaveBeenCalledOnce();
	});

	it('keeps the old key when the re-seal upload fails', async () => {
		await enable(true);
		reply = () => new Response('{}', { status: 500 });
		await cloud.backUpNow();
		expect(cloud.error).toBe('failed');
		await cloud.load();
		reply = () => new Response('{}', { status: 200 });
		app.finishSession(finished('a'));
		await afterDebounce();
		const envelope = parseEnvelope(lastBody());
		expect(await open(envelope, await deriveKey(OLD_PRF))).toContain('"app":"brute"');
	});

	it('keeps encrypting with the old key when the passkey has no PRF', async () => {
		await enable(true);
		passkeyAnswers({});
		await cloud.backUpNow();
		const envelope = parseEnvelope(lastBody());
		expect(envelope.encrypted).toBe(true);
		expect(await open(envelope, await deriveKey(OLD_PRF))).toContain('"app":"brute"');
	});

	it('never prompts on an automatic upload and keeps using the old key', async () => {
		await enable(true);
		app.finishSession(finished('a'));
		await afterDebounce();
		expect(askPasskey).not.toHaveBeenCalled();
		const envelope = parseEnvelope(lastBody());
		expect(await open(envelope, await deriveKey(OLD_PRF))).toContain('"app":"brute"');
	});

	it('restores a backup sealed with the old key and adopts the new key', async () => {
		await enable(true);
		const sealed = await seal(JSON.stringify(app.backup(new Date())), await deriveKey(OLD_PRF));
		reply = () => new Response(JSON.stringify(sealed), { status: 200 });
		expect(await cloud.restore()).not.toBeNull();
		await cloud.adoptRestore();
		reply = () => new Response('{}', { status: 200 });
		await cloud.backUpNow();
		expect(await open(parseEnvelope(lastBody()), await deriveKey(NEW_PRF))).toContain(
			'"app":"brute"'
		);
	});

	it('shows the locked state when neither key opens the backup', async () => {
		const stranger = await deriveKey(new Uint8Array(32).fill(8));
		const sealed = await seal(JSON.stringify(app.backup(new Date())), stranger);
		reply = () => new Response(JSON.stringify(sealed), { status: 200 });
		expect(await cloud.restore()).toBeNull();
		expect(cloud.error).toBe('locked');
	});

	it('restores an encrypted backup on a phone with no key using the new key', async () => {
		const sealed = await seal(JSON.stringify(app.backup(new Date())), await deriveKey(NEW_PRF));
		reply = () => new Response(JSON.stringify(sealed), { status: 200 });
		expect(await cloud.restore()).not.toBeNull();
		await cloud.adoptRestore();
		expect(cloud.encrypted).toBe(true);
	});
});

describe('stored state', () => {
	it('keeps the non-extractable key across a reload', async () => {
		const key = await enable(true);
		app.finishSession(finished('a'));
		await afterDebounce();
		const row = await readMeta<{ key: CryptoKey | null; lastBackupAt: string | null }>(
			app.db,
			'cloud',
			{ key: null, lastBackupAt: null }
		);
		expect(row.key).not.toBeNull();
		expect(row.lastBackupAt).toBe(cloud.lastBackupAt);
		expect(row.key?.extractable).toBe(false);
		expect(key?.extractable).toBe(false);
	});
});
