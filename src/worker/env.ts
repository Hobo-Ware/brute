import type { Auth } from './auth.ts';

export interface Bindings {
	DB: D1Database;
	ASSETS: Fetcher;
	AUTH_URL: string;
	BETTER_AUTH_SECRET: string;
	SIGNUP_LIMIT: RateLimit;
}

type AuthSession = Auth['$Infer']['Session'];

export interface AppEnv {
	Bindings: Bindings;
	Variables: {
		auth: Auth;
		user: AuthSession['user'] | null;
		userId: string;
	};
}
