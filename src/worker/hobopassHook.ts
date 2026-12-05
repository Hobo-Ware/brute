import { Hono } from 'hono';
import type { AppEnv } from './env.ts';
import { isValidHookSignature } from './hookSignature.ts';
import { deleteUserData } from './userData.ts';

function accountDeletedUserId(body: string): string | null {
	let parsed: unknown;
	try {
		parsed = JSON.parse(body);
	} catch {
		return null;
	}
	if (typeof parsed !== 'object' || parsed === null) return null;
	const { type, userId } = parsed as Record<string, unknown>;
	if (type !== 'account.deleted') return null;
	return typeof userId === 'string' && userId.length > 0 ? userId : null;
}

export const hobopassHookRoutes = new Hono<AppEnv>();

hobopassHookRoutes.post('/account-deleted', async (c) => {
	const secret = c.env.APP_HOOK_SECRET;
	if (!secret) return c.json({ error: 'not_configured' }, 503);
	const body = await c.req.text();
	const valid = await isValidHookSignature({
		secret,
		header: c.req.header('hobopass-signature') ?? null,
		body,
		nowSeconds: Math.floor(Date.now() / 1000)
	});
	if (!valid) return c.json({ error: 'unauthorized' }, 401);
	const userId = accountDeletedUserId(body);
	if (!userId) return c.json({ error: 'invalid' }, 400);
	await deleteUserData(c.env.DB, userId);
	return c.json({ deleted: true });
});
