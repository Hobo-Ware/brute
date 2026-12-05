import { readdirSync, readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getPlatformProxy, type PlatformProxy } from 'wrangler';
import type { Bindings, HobopassSession } from './env.ts';
import { app } from './index.ts';

const HOOK_SECRET = 'unit-test-hook-secret';

let proxy: PlatformProxy<Bindings>;
let env: Bindings;
const sessions = new Map<string, HobopassSession>();

const fakeHobopass = {
	getSession: (cookie: string | null) => Promise.resolve(sessions.get(cookie ?? '') ?? null)
};

function signedIn(session: Partial<HobopassSession> = {}): {
	id: string;
	headers: Record<string, string>;
} {
	const id = crypto.randomUUID();
	const cookie = `hobopass=${crypto.randomUUID()}`;
	sessions.set(cookie, {
		userId: id,
		email: `${id}@example.test`,
		emailVerified: true,
		...session
	});
	return { id, headers: { cookie } };
}

async function userRow(id: string): Promise<{ email: string; email_verified: number } | null> {
	return env.DB.prepare('SELECT email, email_verified FROM user WHERE id = ?')
		.bind(id)
		.first<{ email: string; email_verified: number }>();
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
	env = { ...proxy.env, HOBOPASS: fakeHobopass, APP_HOOK_SECRET: HOOK_SECRET };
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

	it('refuses a cookie the sign-in server does not know', async () => {
		signedIn();
		expect((await call('GET', { cookie: 'hobopass=forged' })).status).toBe(401);
	});

	it('refuses a session whose email is not confirmed', async () => {
		const { id, headers } = signedIn({ email: null, emailVerified: false });
		expect((await call('GET', headers)).status).toBe(401);
		expect(await userRow(id)).toBeNull();
	});

	it('creates the user row on first sight and never twice', async () => {
		const { id, headers } = signedIn();
		expect(await userRow(id)).toBeNull();
		expect((await call('GET', headers)).status).toBe(404);
		expect(await userRow(id)).toEqual({ email: `${id}@example.test`, email_verified: 1 });
		expect((await call('GET', headers)).status).toBe(404);
		expect(await count('user', 'id', id)).toBe(1);
	});

	it('answers 404 when the user has no backup yet', async () => {
		const { headers } = signedIn();
		expect((await call('GET', headers)).status).toBe(404);
	});

	it('stores a backup, returns it unchanged and replaces it on the next upload', async () => {
		const { headers } = signedIn();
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
		const { id, headers } = signedIn();
		const plain = JSON.stringify({ v: 1, encrypted: false, gzip: true, data: 'AAAA' });
		expect((await call('PUT', headers, plain)).status).toBe(200);
		const row = await env.DB.prepare('SELECT encrypted, size FROM backup WHERE user_id = ?')
			.bind(id)
			.first<{ encrypted: number; size: number }>();
		expect(row).toEqual({ encrypted: 0, size: plain.length });
	});

	it('keeps each user to their own backup', async () => {
		const a = signedIn();
		const b = signedIn();
		await call('PUT', a.headers, envelope('mine'));
		expect((await call('GET', b.headers)).status).toBe(404);
	});

	it('rejects bodies that are not a backup envelope', async () => {
		const { headers } = signedIn();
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
		const { headers } = signedIn();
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

	it('deletes the backup and the user, and the old auth rows with them', async () => {
		const { id, headers } = signedIn();
		await call('PUT', headers, envelope());
		await env.DB.prepare(
			'INSERT INTO passkey (id, public_key, user_id, credential_id, counter, device_type, backed_up) VALUES (?, ?, ?, ?, 0, ?, 1)'
		)
			.bind(crypto.randomUUID(), 'key', id, crypto.randomUUID(), 'multiDevice')
			.run();
		expect((await call('DELETE', headers)).status).toBe(200);
		expect(await count('backup', 'user_id', id)).toBe(0);
		expect(await count('passkey', 'user_id', id)).toBe(0);
		expect(await count('user', 'id', id)).toBe(0);
	});

	it('never lets the browser cache an API answer', async () => {
		const res = await app.request('/api/unknown', {}, env);
		expect(res.status).toBe(404);
		expect(res.headers.get('cache-control')).toBe('no-store');
	});
});

async function hookSignature(body: string, secret: string, t: number): Promise<string> {
	const key = await crypto.subtle.importKey(
		'raw',
		new TextEncoder().encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const mac = new Uint8Array(
		await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`))
	);
	const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
	return `t=${t},v1=${hex}`;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

async function deleted(
	userId: string,
	options: { secret?: string; t?: number; bindings?: Bindings } = {}
) {
	const body = JSON.stringify({ type: 'account.deleted', userId, sentAt: nowSeconds() });
	const signature = await hookSignature(
		body,
		options.secret ?? HOOK_SECRET,
		options.t ?? nowSeconds()
	);
	return app.request(
		'/api/hobopass/account-deleted',
		{ method: 'POST', headers: { 'hobopass-signature': signature }, body },
		options.bindings ?? env
	);
}

describe('account deleted notice', () => {
	it('deletes the backup and the user, and needs no session', async () => {
		const { id, headers } = signedIn();
		await call('PUT', headers, envelope());
		expect(await count('backup', 'user_id', id)).toBe(1);
		const res = await deleted(id);
		expect(res.status).toBe(200);
		expect(await count('backup', 'user_id', id)).toBe(0);
		expect(await count('user', 'id', id)).toBe(0);
	});

	it('keeps every other user untouched', async () => {
		const gone = signedIn();
		const kept = signedIn();
		await call('PUT', gone.headers, envelope());
		await call('PUT', kept.headers, envelope());
		expect((await deleted(gone.id)).status).toBe(200);
		expect(await count('backup', 'user_id', kept.id)).toBe(1);
		expect(await count('user', 'id', kept.id)).toBe(1);
	});

	it('answers 2xx again for a repeat and for a user it never knew', async () => {
		const { id } = signedIn();
		expect((await deleted(id)).status).toBe(200);
		expect((await deleted(id)).status).toBe(200);
		expect((await deleted(crypto.randomUUID())).status).toBe(200);
	});

	it('answers 401 for a signature made with another secret', async () => {
		const { id, headers } = signedIn();
		await call('PUT', headers, envelope());
		expect((await deleted(id, { secret: 'another-secret' })).status).toBe(401);
		expect(await count('backup', 'user_id', id)).toBe(1);
	});

	it('answers 401 when the body was changed after signing', async () => {
		const { id, headers } = signedIn();
		await call('PUT', headers, envelope());
		const body = JSON.stringify({ type: 'account.deleted', userId: id, sentAt: nowSeconds() });
		const signature = await hookSignature(body, HOOK_SECRET, nowSeconds());
		const res = await app.request(
			'/api/hobopass/account-deleted',
			{ method: 'POST', headers: { 'hobopass-signature': signature }, body: `${body} ` },
			env
		);
		expect(res.status).toBe(401);
		expect(await count('backup', 'user_id', id)).toBe(1);
	});

	it('answers 401 without a signature header or with a malformed one', async () => {
		const { id } = signedIn();
		const body = JSON.stringify({ type: 'account.deleted', userId: id, sentAt: nowSeconds() });
		const headerCases: Record<string, string>[] = [
			{},
			{ 'hobopass-signature': 'nonsense' },
			{ 'hobopass-signature': 't=1,v1=zz' }
		];
		for (const headers of headerCases) {
			const res = await app.request(
				'/api/hobopass/account-deleted',
				{ method: 'POST', headers, body },
				env
			);
			expect(res.status).toBe(401);
		}
		expect(await count('user', 'id', id)).toBe(0);
	});

	it('answers 401 for a timestamp more than five minutes away', async () => {
		const { id, headers } = signedIn();
		await call('PUT', headers, envelope());
		expect((await deleted(id, { t: nowSeconds() - 301 })).status).toBe(401);
		expect((await deleted(id, { t: nowSeconds() + 301 })).status).toBe(401);
		expect(await count('backup', 'user_id', id)).toBe(1);
	});

	it('answers 503 when the secret is not set', async () => {
		const { id, headers } = signedIn();
		await call('PUT', headers, envelope());
		const res = await deleted(id, { bindings: { ...env, APP_HOOK_SECRET: undefined } });
		expect(res.status).toBe(503);
		expect(await count('backup', 'user_id', id)).toBe(1);
	});

	it('answers 400 for a signed body that is not an account deletion', async () => {
		const body = JSON.stringify({ type: 'other', userId: 'x' });
		const signature = await hookSignature(body, HOOK_SECRET, nowSeconds());
		const res = await app.request(
			'/api/hobopass/account-deleted',
			{ method: 'POST', headers: { 'hobopass-signature': signature }, body },
			env
		);
		expect(res.status).toBe(400);
	});
});
