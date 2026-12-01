import { tick } from 'svelte';
import { reducedMotion, vibrate } from './feedback.ts';

export const LONG_PRESS_MS = 200;
const MOVE_TOLERANCE = 8;
const SNAP_DWELL_MS = 260;
const EDGE = 72;

export interface DropResult {
	from: number;
	to: number;
	snapAfter: number | null;
}

export interface PressOptions {
	id: string;
	el: HTMLElement;
	units: HTMLElement[];
	rows: HTMLElement[];
	snap: boolean;
	ondrop: (result: DropResult) => void;
}

interface Measured {
	el: HTMLElement;
	top: number;
	height: number;
}

export class Sortable {
	dragId = $state<string | null>(null);
	snapId = $state<string | null>(null);
	justDropped = false;

	#opts: PressOptions | null = null;
	#timer: ReturnType<typeof setTimeout> | undefined;
	#dwell: ReturnType<typeof setTimeout> | undefined;
	#startX = 0;
	#startY = 0;
	#startScroll = 0;
	#clientY = 0;
	#index = -1;
	#units: Measured[] = [];
	#rows: Measured[] = [];
	#dragTop = 0;
	#dragH = 0;
	#insert = 0;
	#snapCandidate: number | null = null;
	#snapAfter: number | null = null;
	#frame = 0;
	#zoneCandidate: number | null = null;

	press(event: PointerEvent, opts: PressOptions): void {
		if (event.button !== 0 || this.dragId) return;
		const target = event.target as HTMLElement;
		const control = target.closest('button, input, select, textarea, a, label, [data-nodrag]');
		if (control && !control.hasAttribute('data-grab')) return;
		this.#opts = opts;
		this.#startX = event.clientX;
		this.#startY = event.clientY;
		this.#clientY = event.clientY;
		window.addEventListener('pointermove', this.#onMove, { passive: true });
		window.addEventListener('pointerup', this.#onUp);
		window.addEventListener('pointercancel', this.#onCancel);
		this.#timer = setTimeout(() => this.#lift(), LONG_PRESS_MS);
	}

	#onMove = (event: PointerEvent) => {
		this.#clientY = event.clientY;
		if (!this.dragId) {
			if (Math.hypot(event.clientX - this.#startX, event.clientY - this.#startY) > MOVE_TOLERANCE) {
				this.#teardown();
			}
			return;
		}
		this.#update();
	};

	#onUp = () => {
		if (this.dragId) void this.#drop();
		else this.#teardown();
	};

	#onCancel = () => {
		if (this.dragId) void this.#drop(true);
		else this.#teardown();
	};

	#blockTouch = (event: TouchEvent) => {
		if (this.dragId) event.preventDefault();
	};

	#measure(el: HTMLElement): Measured {
		const rect = el.getBoundingClientRect();
		return { el, top: rect.top + window.scrollY, height: rect.height };
	}

	#lift(): void {
		const opts = this.#opts;
		if (!opts) return;
		this.#index = opts.units.indexOf(opts.el);
		if (this.#index === -1) return this.#teardown();
		this.#units = opts.units.map((el) => this.#measure(el));
		this.#rows = opts.rows
			.filter((el) => el !== opts.el && !opts.el.contains(el))
			.map((el) => this.#measure(el));
		const dragged = this.#units[this.#index];
		const next = this.#units[this.#index + 1];
		const gap = next ? Math.max(8, next.top - (dragged.top + dragged.height)) : 16;
		this.#dragTop = dragged.top;
		this.#dragH = dragged.height + Math.min(gap, 64);
		this.#startScroll = window.scrollY;
		this.dragId = opts.id;
		vibrate(12);
		document.addEventListener('touchmove', this.#blockTouch, { passive: false });
		for (const row of this.#rows) {
			row.el.style.transition = reducedMotion()
				? 'none'
				: 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1)';
		}
		opts.el.style.transition = 'none';
		opts.el.style.zIndex = '30';
		opts.el.style.position = 'relative';
		this.#update();
		this.#loop();
	}

	#loop = () => {
		if (!this.dragId) return;
		const y = this.#clientY;
		let delta = 0;
		if (y < EDGE) delta = -Math.ceil((EDGE - y) / 6);
		else if (y > window.innerHeight - EDGE)
			delta = Math.ceil((y - (window.innerHeight - EDGE)) / 6);
		if (delta) {
			window.scrollBy(0, delta);
			this.#update();
		}
		this.#frame = requestAnimationFrame(this.#loop);
	};

	#update(): void {
		const opts = this.#opts;
		if (!opts) return;
		const pageY = this.#clientY + window.scrollY;
		const dy = pageY - (this.#startY + this.#startScroll);
		const scale = reducedMotion() ? '' : ' scale(1.03)';
		opts.el.style.transform = `translateY(${dy}px)${scale}`;

		const base = (m: Measured) => m.top - (m.top > this.#dragTop ? this.#dragH : 0);
		const others = this.#units.filter((_, i) => i !== this.#index);
		let k = 0;
		for (const m of others) if (base(m) + m.height / 2 < pageY) k++;
		this.#insert = k;
		const last = others[others.length - 1];
		const insertY =
			k < others.length
				? base(others[k])
				: last
					? base(last) + last.height + 1
					: Number.POSITIVE_INFINITY;

		for (const row of this.#rows) {
			const b = base(row);
			const shift =
				(row.top > this.#dragTop ? -this.#dragH : 0) + (b >= insertY - 1 ? this.#dragH : 0);
			row.el.style.transform = shift ? `translateY(${shift}px)` : '';
		}

		let candidate: number | null = null;
		if (opts.snap && k > 0) {
			const a = others[k - 1];
			const aTop = base(a);
			if (pageY > aTop + a.height * 0.55 && pageY < aTop + a.height + 14) candidate = k - 1;
		}
		this.#setCandidate(candidate, others);
	}

	#setCandidate(candidate: number | null, others: Measured[]): void {
		if (candidate === this.#zoneCandidate) return;
		this.#zoneCandidate = candidate;
		clearTimeout(this.#dwell);
		this.#snapAfter = null;
		this.snapId = null;
		this.#snapCandidate = candidate;
		if (candidate === null) return;
		const el = others[candidate].el;
		this.#dwell = setTimeout(() => {
			if (this.#snapCandidate !== candidate) return;
			this.#snapAfter = candidate;
			this.snapId = el.dataset.id ?? null;
			vibrate(8);
		}, SNAP_DWELL_MS);
	}

	async #drop(cancelled = false): Promise<void> {
		const opts = this.#opts;
		const id = this.dragId;
		const from = this.#index;
		const to = this.#insert;
		const snapAfter = this.#snapAfter;
		const draggedRect = opts?.el.getBoundingClientRect();
		this.#teardown();
		if (!opts || !id) return;
		this.justDropped = true;
		setTimeout(() => (this.justDropped = false), 50);

		const changed = !cancelled && (snapAfter !== null || to !== from);
		if (changed) opts.ondrop({ from, to, snapAfter });
		await tick();

		for (const el of [opts.el, ...this.#rows.map((r) => r.el)]) {
			el.style.transition = 'none';
			el.style.transform = '';
			el.style.zIndex = '';
			el.style.position = '';
		}
		const container = opts.el.closest('[data-sortable]') ?? document;
		const landed = container.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
		if (!landed || !draggedRect || reducedMotion()) return;
		const now = landed.getBoundingClientRect();
		const offset = draggedRect.top - now.top;
		if (Math.abs(offset) < 1) return;
		landed.style.transition = 'none';
		landed.style.transform = `translateY(${offset}px)`;
		requestAnimationFrame(() => {
			landed.style.transition = 'transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)';
			landed.style.transform = '';
			setTimeout(() => (landed.style.transition = ''), 240);
		});
	}

	#teardown(): void {
		clearTimeout(this.#timer);
		clearTimeout(this.#dwell);
		cancelAnimationFrame(this.#frame);
		window.removeEventListener('pointermove', this.#onMove);
		window.removeEventListener('pointerup', this.#onUp);
		window.removeEventListener('pointercancel', this.#onCancel);
		document.removeEventListener('touchmove', this.#blockTouch);
		this.dragId = null;
		this.snapId = null;
		this.#zoneCandidate = null;
		this.#snapCandidate = null;
		this.#snapAfter = null;
	}
}
