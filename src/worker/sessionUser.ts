import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import type { Bindings, HobopassSession } from './env.ts';
import { user } from './schema.ts';

const DISPLAY_NAME = 'BRUTE';

async function ensureUserRow(db: D1Database, userId: string, email: string): Promise<void> {
	const orm = drizzle(db);
	const [existing] = await orm
		.select({ id: user.id })
		.from(user)
		.where(eq(user.id, userId))
		.limit(1);
	if (existing) return;
	await orm
		.insert(user)
		.values({ id: userId, name: DISPLAY_NAME, email, emailVerified: true })
		.onConflictDoNothing();
}

function isConfirmed(
	session: HobopassSession | null
): session is HobopassSession & { email: string } {
	return session !== null && session.emailVerified && session.email !== null;
}

export async function sessionUser(
	env: Pick<Bindings, 'DB' | 'HOBOPASS'>,
	cookieHeader: string | null
): Promise<{ id: string } | null> {
	if (!cookieHeader) return null;
	const session = await env.HOBOPASS.getSession(cookieHeader);
	if (!isConfirmed(session)) return null;
	await ensureUserRow(env.DB, session.userId, session.email);
	return { id: session.userId };
}
