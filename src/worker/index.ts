import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { backupRoutes } from './backup.ts';
import type { AppEnv } from './env.ts';
import { hobopassHookRoutes } from './hobopassHook.ts';
import { sessionUser } from './sessionUser.ts';
import { appResponse, retireWorkerResponse, route, siteResponse } from './site.ts';

const sessionMiddleware = createMiddleware<AppEnv>(async (c, next) => {
	c.set('user', await sessionUser(c.env, c.req.header('cookie') ?? null));
	await next();
});

export const app = new Hono<AppEnv>();

app.use('/api/*', async (c, next) => {
	await next();
	c.header('cache-control', 'no-store');
});

app.route('/api/hobopass', hobopassHookRoutes);

app.use('/api/*', sessionMiddleware);

app.route('/api/backup', backupRoutes);

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404));

app.all('*', (c) => {
	const target = route(new URL(c.req.url));
	switch (target.kind) {
		case 'app':
			return appResponse(c.req.raw, c.env.ASSETS);
		case 'redirect':
			return c.redirect(target.location, 301);
		case 'retire-worker':
			return retireWorkerResponse();
		case 'site':
			return siteResponse(c.req.raw, target.upstream);
	}
});

export default app;
