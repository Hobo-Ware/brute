export interface Debounced {
	(): void;
	cancel(): void;
}

export function debounce(run: () => void, waitMs: number): Debounced {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const call = (() => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			timer = undefined;
			run();
		}, waitMs);
	}) as Debounced;
	call.cancel = () => {
		clearTimeout(timer);
		timer = undefined;
	};
	return call;
}
