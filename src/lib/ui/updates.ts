export interface UpdateHost {
	container: ServiceWorkerContainer;
	document: Document;
	reload: () => void;
	busy: () => boolean;
}

export function watchForUpdates(registration: ServiceWorkerRegistration, host: UpdateHost) {
	const { container, document } = host;
	const hadController = container.controller !== null;
	let pending = false;
	let reloading = false;

	const apply = () => {
		if (!pending || reloading || host.busy()) return;
		reloading = true;
		host.reload();
	};

	container.addEventListener('controllerchange', () => {
		if (!hadController) return;
		pending = true;
		apply();
	});

	document.addEventListener('visibilitychange', () => {
		if (document.visibilityState === 'visible') void registration.update().catch(() => {});
	});

	return apply;
}
