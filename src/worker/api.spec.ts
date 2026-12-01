import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy, type PlatformProxy } from 'wrangler';
import { createAuth } from './auth.ts';
import type { Bindings } from './env.ts';
import { app } from './index.ts';

let proxy: PlatformProxy<Bindings>;
let env: Bindings;

async function sign(value: string, secret: string): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(value));
	const signature = btoa(String.fromCharCode(...new Uint8Array(mac)));
	return encodeURIComponent(`${value}.${signature}`);
}

async function signedIn(): Promise<{ id: string; headers: Record<string, string> }> {
	const context = await createAuth(env).$context;
	const created = await context.internalAdapter.createUser(
		{
			email: `${crypto.randomUUID()}@users.brute.invalid`,
			name: 'BRUTE',
			emailVerified: false
		},
		{ method: 'passkey' }
	);
	const made = await context.internalAdapter.createSession(created.id);
	const cookie = await sign(made.token, env.BETTER_AUTH_SECRET);
	return { id: created.id, headers: { cookie: `better-auth.session_token=${cookie}` } };
}

const envelope = (data = 'AAAA') =>
	JSON.stringify({ v: 1, encrypted: true, gzip: true, iv: 'BBBB', data });

function call(method: string, headers: Record<string, string> = {}, body?: string) {
	return app.request('/api/backup', { method, headers, body }, env);
}

async function count(table: string, column: string, id: string): Promise<number> {
	const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${column} = ?`)
		.bind(id)
		.first<{ n: number }>();
	return row?.n ?? 0;
}

beforeAll(async () => {
	proxy = await getPlatformProxy<Bindings>({ persist: false });
	env = {
		...proxy.env,
		AUTH_URL: 'http://localhost:8788',
		BETTER_AUTH_SECRET: 'unit-test-secret-that-is-long-enough-for-hmac',
		SIGNUP_LIMIT: { limit: () => Promise.resolve({ success: true }) }
	};
	const files = readdirSync('migrations')
		.filter((f) => f.endsWith('.sql'))
		.sort();
	for (const file of files) {
		const statements = readFileSync(`migrations/${file}`, 'utf8').split('--> statement-breakpoint');
		for (const statement of statements) await env.DB.prepare(statement).run();
	}
});

afterAll(async () => {
	await proxy.dispose();
});

describe('backup API', () => {
	it('refuses every method without a session', async () => {
		for (const method of ['PUT', 'GET', 'DELETE']) {
			const res = await call(method, {}, method === 'PUT' ? envelope() : undefined);
			expect(res.status).toBe(401);
		}
	});

	it('refuses a cookie that was not signed by the server', async () => {
		const { headers } = await signedIn();
		const forged = { cookie: headers.cookie.replace(/\.[^.]*$/, '.AAAA') };
		expect((await call('GET', forged)).status).toBe(401);
	});

	it('answers 404 when the user has no backup yet', async () => {
		const { headers } = await signedIn();
		expect((await call('GET', headers)).status).toBe(404);
	});

	it('stores a backup, returns it unchanged and replaces it on the next upload', async () => {
		const { headers } = await signedIn();
		const first = envelope('first');
		expect((await call('PUT', headers, first)).status).toBe(200);
		const got = await call('GET', headers);
		expect(got.status).toBe(200);
		expect(await got.text()).toBe(first);

		const second = envelope('second');
		expect((await call('PUT', headers, second)).status).toBe(200);
		expect(await (await call('GET', headers)).text()).toBe(second);
	});

	it('stores the plain fallback format', async () => {
		const { id, headers } = await signedIn();
		const plain = JSON.stringify({ v: 1, encrypted: false, gzip: true, data: 'AAAA' });
		expect((await call('PUT', headers, plain)).status).toBe(200);
		const row = await env.DB.prepare('SELECT encrypted, size FROM backup WHERE user_id = ?')
			.bind(id)
			.first<{ encrypted: number; size: number }>();
		expect(row).toEqual({ encrypted: 0, size: plain.length });
	});

	it('keeps each user to their own backup', async () => {
		const a = await signedIn();
		const b = await signedIn();
		await call('PUT', a.headers, envelope('mine'));
		expect((await call('GET', b.headers)).status).toBe(404);
	});

	it('rejects bodies that are not a backup envelope', async () => {
		const { headers } = await signedIn();
		for (const body of [
			'not json',
			'[]',
			JSON.stringify({ v: 2, encrypted: false, gzip: true, data: 'AAAA' }),
			JSON.stringify({ v: 1, encrypted: false, data: 'AAAA' }),
			JSON.stringify({ v: 1, encrypted: true, gzip: true, data: 'AAAA' }),
			JSON.stringify({ v: 1, encrypted: false, gzip: true })
		]) {
			expect((await call('PUT', headers, body)).status).toBe(400);
		}
	});

	it('answers 413 for a body of 1,500,001 bytes and accepts one of exactly 1,500,000', async () => {
		const { headers } = await signedIn();
		const pad = (extra: number) => {
			const bare = envelope('').length;
			return envelope('x'.repeat(1_500_000 - bare + extra));
		};
		const over = pad(1);
		expect(new TextEncoder().encode(over).byteLength).toBe(1_500_001);
		expect((await call('PUT', headers, over)).status).toBe(413);
		const exact = pad(0);
		expect(new TextEncoder().encode(exact).byteLength).toBe(1_500_000);
		expect((await call('PUT', headers, exact)).status).toBe(200);
	});

	it('deletes the backup, passkeys, sessions and the user', async () => {
		const { id, headers } = await signedIn();
		await call('PUT', headers, envelope());
		await env.DB.prepare(
			'INSERT INTO passkey (id, public_key, user_id, credential_id, counter, device_type, backed_up) VALUES (?, ?, ?, ?, 0, ?, 1)'
		)
			.bind(crypto.randomUUID(), 'key', id, crypto.randomUUID(), 'multiDevice')
			.run();
		expect((await call('DELETE', headers)).status).toBe(200);
		expect(await count('backup', 'user_id', id)).toBe(0);
		expect(await count('passkey', 'user_id', id)).toBe(0);
		expect(await count('session', 'user_id', id)).toBe(0);
		expect(await count('user', 'id', id)).toBe(0);
		expect((await call('GET', headers)).status).toBe(401);
	});

	it('never lets the browser cache an API answer', async () => {
		const res = await app.request('/api/unknown', {}, env);
		expect(res.status).toBe(404);
		expect(res.headers.get('cache-control')).toBe('no-store');
	});

	it('answers 429 on the two sign-up routes when the limiter says no', async () => {
		const keys: string[] = [];
		const limited = {
			...env,
			SIGNUP_LIMIT: {
				limit: ({ key }: { key: string }) => {
					keys.push(key);
					return Promise.resolve({ success: false });
				}
			}
		};
		for (const path of [
			'/api/auth/passkey/generate-register-options',
			'/api/auth/passkey/verify-registration'
		]) {
			const res = await app.request(
				path,
				{
					method: path.includes('verify') ? 'POST' : 'GET',
					headers: { 'cf-connecting-ip': '203.0.113.7' }
				},
				limited
			);
			expect(res.status).toBe(429);
			expect(await res.json()).toEqual({ error: 'rate_limited' });
		}
		expect(keys).toEqual(['203.0.113.7', '203.0.113.7']);
	});

	it('does not rate limit sign-in', async () => {
		const limited = {
			...env,
			SIGNUP_LIMIT: { limit: () => Promise.resolve({ success: false }) }
		};
		const res = await app.request('/api/auth/passkey/generate-authenticate-options', {}, limited);
		expect(res.status).toBe(200);
	});
});
