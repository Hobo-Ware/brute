import { randomUUID } from 'node:crypto';
import { defineConfig, devices } from '@playwright/test';

const CLOUD_PORT = 8788;
const CLOUD_STATE = '.wrangler/e2e';
const CLOUD_ARGS = [
	'--local',
	`--persist-to ${CLOUD_STATE}`,
	`--port ${CLOUD_PORT}`,
	`--local-upstream localhost:${CLOUD_PORT}`,
	`--var AUTH_URL:http://localhost:${CLOUD_PORT}`,
	`--var BETTER_AUTH_SECRET:${randomUUID()}${randomUUID()}`
].join(' ');

export default defineConfig({
	testDir: 'tests',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['list'], ['github']] : 'list',
	use: {
		...devices['Desktop Chrome'],
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		trace: 'retain-on-failure'
	},
	projects: [
		{
			name: 'app',
			testMatch: '**/*.e2e.ts',
			testIgnore: '**/*.cloud.e2e.ts',
			use: { baseURL: 'http://localhost:4173' }
		},
		{
			name: 'cloud',
			testMatch: '**/*.cloud.e2e.ts',
			use: { baseURL: `http://localhost:${CLOUD_PORT}` }
		}
	],
	webServer: [
		{
			command: 'bun run build && bun run preview --port 4173 --strictPort',
			port: 4173,
			reuseExistingServer: !process.env.CI,
			timeout: 120_000
		},
		{
			command: `rm -rf ${CLOUD_STATE} && bunx wrangler d1 migrations apply brute --local --persist-to ${CLOUD_STATE} && bunx wrangler dev ${CLOUD_ARGS}`,
			port: CLOUD_PORT,
			reuseExistingServer: false,
			timeout: 120_000
		}
	]
});
