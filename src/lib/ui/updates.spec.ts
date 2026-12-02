import { describe, expect, it, vi } from 'vitest';
import { watchForUpdates } from './updates.ts';

function setup(options: { controlled?: boolean; busy?: boolean } = {}) {
	const container = Object.assign(new EventTarget(), {
		controller: options.controlled === false ? null : {}
	});
	const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
	const registration = Object.assign(new EventTarget(), {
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
	const takeOver = () => container.dispatchEvent(new Event('controllerchange'));
	return {
		apply,
		doc,
		registration,
		reload,
		takeOver,
		setBusy: (value: boolean) => (busy = value)
	};
}

describe('app updates', () => {
	it('reloads once when a new version takes over', () => {
		const { takeOver, reload } = setup();
		takeOver();
		takeOver();
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('waits during a workout and reloads after leaving it', () => {
		const { takeOver, reload, apply, setBusy } = setup({ busy: true });
		takeOver();
		apply();
		expect(reload).not.toHaveBeenCalled();
		setBusy(false);
		apply();
		expect(reload).toHaveBeenCalledTimes(1);
	});

	it('does not reload when nothing new took over', () => {
		const { apply, reload } = setup();
		apply();
		expect(reload).not.toHaveBeenCalled();
	});

	it('does not reload on the very first install', () => {
		const { takeOver, reload } = setup({ controlled: false });
		takeOver();
		expect(reload).not.toHaveBeenCalled();
	});

	it('checks for a new version when the app comes back to the front', () => {
		const { doc, registration } = setup();
		doc.dispatchEvent(new Event('visibilitychange'));
		expect(registration.update).toHaveBeenCalledTimes(1);
	});
});
