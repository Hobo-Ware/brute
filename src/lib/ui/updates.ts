export interface UpdateHost {
	container: ServiceWorkerContainer;
	document: Document;
	reload: () => void;
	busy: () => boolean;
}

export function watchForUpdates(registration: ServiceWorkerRegistration, host: UpdateHost) {
	const { container, document } = host;
	const hadController = container.controller !== null;
	let reloading = false;

	container.addEventListener('controllerchange', () => {
		if (!hadController || reloading) return;
		reloading = true;
		host.reload();
	});

	const apply = () => {
		const waiting = registration.waiting;
		if (!waiting || container.controller === null || host.busy()) return;
		waiting.postMessage('skip-waiting');
	};

	registration.addEventListener('updatefound', () => {
		const installing = registration.installing;
		installing?.addEventListener('statechange', () => {
			if (installing.state === 'installed') apply();
		});
	});

	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') void registration.update().catch(() => {});
	});

	apply();
	return apply;
}
