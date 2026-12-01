import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { debounce } from './debounce.ts';

describe('debounce', () => {
	beforeEach(() => vi.useFakeTimers());
	afterEach(() => vi.useRealTimers());

	it('runs once for a burst of calls', () => {
		const run = vi.fn();
		const call = debounce(run, 3000);
		call();
		vi.advanceTimersByTime(1000);
		call();
		vi.advanceTimersByTime(1000);
		call();
		vi.advanceTimersByTime(2999);
		expect(run).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(run).toHaveBeenCalledTimes(1);
	});

	it('runs again for a call after the wait', () => {
		const run = vi.fn();
		const call = debounce(run, 3000);
		call();
		vi.advanceTimersByTime(3000);
		call();
		vi.advanceTimersByTime(3000);
		expect(run).toHaveBeenCalledTimes(2);
	});

	it('does not run after cancel', () => {
		const run = vi.fn();
		const call = debounce(run, 3000);
		call();
		call.cancel();
		vi.advanceTimersByTime(10_000);
		expect(run).not.toHaveBeenCalled();
	});
});
