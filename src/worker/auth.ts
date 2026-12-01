import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/d1';
import type { Bindings } from './env.ts';
import * as schema from './schema.ts';

const YEAR_SECONDS = 365 * 24 * 60 * 60;
const DAY_SECONDS = 24 * 60 * 60;

const instances = new WeakMap<Bindings, Auth>();

const build = (env: Bindings) => {
	const url = new URL(env.AUTH_URL);
	return betterAuth({
		baseURL: env.AUTH_URL,
		secret: env.BETTER_AUTH_SECRET,
		database: drizzleAdapter(drizzle(env.DB, { schema }), { provider: 'sqlite', schema }),
		emailAndPassword: { enabled: false },
		session: { expiresIn: YEAR_SECONDS, updateAge: DAY_SECONDS },
		advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
		plugins: [
			passkey({
				rpID: url.hostname,
				rpName: 'BRUTE',
				origin: url.origin,
				registration: {
					requireSession: false,
					resolveUser: () => ({ id: crypto.randomUUID(), name: 'BRUTE' }),
					afterVerification: async ({ ctx }) => {
						const created = await ctx.context.internalAdapter.createUser(
							{
								email: `${crypto.randomUUID()}@users.brute.invalid`,
								name: 'BRUTE',
								emailVerified: false
							},
							{ method: 'passkey' }
						);
						return { userId: created.id };
					}
				}
			})
		]
	});
};

export type Auth = ReturnType<typeof build>;

export const createAuth = (env: Bindings): Auth => {
	const existing = instances.get(env);
	if (existing) return existing;
	const auth = build(env);
	instances.set(env, auth);
	return auth;
};
