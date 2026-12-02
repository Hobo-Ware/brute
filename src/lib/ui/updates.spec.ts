import { describe, expect, it, vi } from 'vitest';
import { watchForUpdates } from './updates.ts';

function setup(options: { controlled?: boolean; waiting?: boolean; busy?: boolean } = {}) {
	const container = Object.assign(new EventTarget(), {
		controller: options.controlled === false ? null : {}
	});
	const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
	const waiting = { postMessage: vi.fn() };
	const installing = Object.assign(new EventTarget(), {
		state: 'installing',
		postMessage: vi.fn()
	});
	const registration = Object.assign(new EventTarget(), {
		waiting: options.waiting ? waiting : null,
		installing: null as typeof installing | null,
		update: vi.fn(() => Promise.resolve())
	});
	let busy = options.busy ?? false;
	const reload = vi.fn();
	const apply = watchForUpdates(registration as unknown as ServiceWorkerRegistration, {
		container: container as unknown as ServiceWorkerContainer,
		document: doc as unknown as Document,
		reload,
		busy: () => busy
	});
	return {
		apply,
		container,
		doc,
		waiting,
		installing,
		registration,
		reload,
		setBusy: (value: boolean) => (busy = value)
	};
}

describe('app updates', () => {
	it('switches to a version that was already waiting', () => {
		const { waiting } = setup({ waiting: true });
		expect(waiting.postMessage).toHaveBeenCalledWith('skip-waiting');
	});

	it('switches as soon as a new version finishes installing', () => {
		const { registration, installing } = setup();
		registration.installing = installing;
		registration.dispatchEvent(new Event('updatefound'));
		registration.waiting = installing;
		installing.state = 'installed';
		installing.dispatchEvent(new Event('statechange'));
		expect(installing.postMessage).toHaveBeenCalledWith('skip-waiting');
	});

	it('holds the new version during a workout and switches after leaving it', () => {
		const { waiting, apply, setBusy } = setup({ waiting: true, busy: true });
		expect(waiting.postMessage).not.toHaveBeenCalled();
		setBusy(false);
		apply();
		expect(waiting.postMessage).toHaveBeenCalledWith('skip-waiting');
	});

	it('reloads once when the new version takes over', () => {
		const { container, reload } = setup();
		container.dispatchEvent(new Event('controllerchange'));
		container.dispatchEvent(new Event('controllerchange'));
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('does not reload on the very first install', () => {
		const { container, reload, waiting } = setup({ controlled: false, waiting: true });
		container.dispatchEvent(new Event('controllerchange'));
		expect(reload).not.toHaveBeenCalled();
		expect(waiting.postMessage).not.toHaveBeenCalled();
	});

	it('checks for a new version when the app comes back to the front', () => {
		const { doc, registration } = setup();
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(registration.update).toHaveBeenCalledTimes(1);
	});
});
