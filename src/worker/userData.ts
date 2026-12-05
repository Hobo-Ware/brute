import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import { backup, user } from './schema.ts';

export async function deleteUserData(db: D1Database, userId: string): Promise<void> {
	const orm = drizzle(db);
	await orm.batch([
		orm.delete(backup).where(eq(backup.userId, userId)),
		orm.delete(user).where(eq(user.id, userId))
	]);
}
