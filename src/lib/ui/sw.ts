import { dev } from '$app/env';
import { resolve } from '$app/paths';
import { watchForUpdates } from './updates.ts';

let applyUpdate: () => void = () => {};

export function registerServiceWorker(busy: () => boolean): void {
	if (dev || !('serviceWorker' in navigator)) return;
	void navigator.serviceWorker
		.register(`${resolve('/').replace(/\/$/, '')}/service-worker.js`, { type: 'module' })
		.then((registration) => {
			applyUpdate = watchForUpdates(registration, {
				container: navigator.serviceWorker,
				document,
				reload: () => location.reload(),
				busy
			});
		});
}

export function applyWaitingUpdate(): void {
	applyUpdate();
}
