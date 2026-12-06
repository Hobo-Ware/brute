import type { Action } from 'svelte/action';

const MIN_DISTANCE = 48;

export interface SwipeOptions {
	onswipe: (step: 1 | -1) => void;
	ignore?: () => boolean;
}

function swallowClick(event: MouseEvent) {
	event.stopPropagation();
	event.preventDefault();
}

export const swipe: Action<HTMLElement, SwipeOptions> = (node, initial) => {
	let options = initial;
	let start: { x: number; y: number; id: number } | null = null;

	function stop() {
		start = null;
		window.removeEventListener('pointerup', up, { capture: true });
		window.removeEventListener('pointercancel', stop, { capture: true });
	}

	function up(event: PointerEvent) {
		if (!start || event.pointerId !== start.id) return;
		const dx = event.clientX - start.x;
		const dy = event.clientY - start.y;
		stop();
		if (Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return;
		if (options.ignore?.()) return;
		window.addEventListener('click', swallowClick, { capture: true, once: true });
		setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }));
		options.onswipe(dx < 0 ? 1 : -1);
	}

	function down(event: PointerEvent) {
		if (!event.isPrimary) return;
		stop();
		start = { x: event.clientX, y: event.clientY, id: event.pointerId };
		window.addEventListener('pointerup', up, { capture: true, passive: true });
		window.addEventListener('pointercancel', stop, { capture: true, passive: true });
	}

	node.addEventListener('pointerdown', down, { passive: true });
	return {
		update(next) {
			options = next;
		},
		destroy() {
			stop();
			node.removeEventListener('pointerdown', down);
			window.removeEventListener('click', swallowClick, { capture: true });
		}
	};
};
