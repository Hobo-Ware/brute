import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deriveKey, open, parseEnvelope } from '../cloud/crypto.ts';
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

async function enable(encrypted: boolean) {
	const key = encrypted ? await deriveKey(new Uint8Array(32).fill(3)) : null;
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
