export interface HobopassSession {
	userId: string;
	email: string | null;
	emailVerified: boolean;
}

export interface HobopassBinding {
	getSession(cookieHeader: string | null): Promise<HobopassSession | null>;
}

export interface Bindings {
	DB: D1Database;
	ASSETS: Fetcher;
	HOBOPASS: HobopassBinding;
	APP_HOOK_SECRET?: string;
}

export interface AppEnv {
	Bindings: Bindings;
	Variables: {
		user: { id: string } | null;
		userId: string;
	};
}
