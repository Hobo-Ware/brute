import { dev } from '$app/env';

export function registerServiceWorker(): void {
	if (dev || !('serviceWorker' in navigator)) return;
	void navigator.serviceWorker.register('/service-worker.js', { type: 'module' });
}
