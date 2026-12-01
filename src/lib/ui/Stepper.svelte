<script lang="ts">
	import { t } from '../i18n/index.svelte.ts';

	interface Props {
		value: number | null;
		step: number;
		min?: number;
		max?: number;
		label: string;
		format?: (v: number | null) => string;
		onchange: (v: number | null) => void;
		compact?: boolean;
		emptyBelowMin?: boolean;
	}

	let {
		value,
		step,
		min = 0,
		max = Number.MAX_SAFE_INTEGER,
		label,
		format = (v) => (v === null ? '-' : String(v)),
		onchange,
		compact = false,
		emptyBelowMin = false
	}: Props = $props();

	let timer: ReturnType<typeof setTimeout> | undefined;

	function bump(dir: 1 | -1) {
		const current = value ?? (dir > 0 ? min - step : min);
		let next = Math.round((current + dir * step) * 1000) / 1000;
		if (next < min) {
			if (emptyBelowMin) return onchange(null);
			next = min;
		}
		if (next > max) next = max;
		if (next !== value) onchange(next);
	}

	function hold(dir: 1 | -1) {
		bump(dir);
		let delay = 380;
		const repeat = () => {
			bump(dir);
			delay = Math.max(60, delay * 0.8);
			timer = setTimeout(repeat, delay);
		};
		timer = setTimeout(repeat, delay);
	}

	function release() {
		clearTimeout(timer);
	}

	function key(event: KeyboardEvent, dir: 1 | -1) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			bump(dir);
		}
	}
</script>

<div class="stepper" class:compact role="group" aria-label={label}>
	<button
		type="button"
		aria-label={t('stepper.less', { label })}
		onpointerdown={(e) => {
			e.stopPropagation();
			hold(-1);
		}}
		onpointerup={release}
		onpointerleave={release}
		onpointercancel={release}
		onclick={(e) => e.stopPropagation()}
		onkeydown={(e) => key(e, -1)}
	>
		−
	</button>
	<output aria-live="polite" aria-label={label}>{format(value)}</output>
	<button
		type="button"
		aria-label={t('stepper.more', { label })}
		onpointerdown={(e) => {
			e.stopPropagation();
			hold(1);
		}}
		onpointerup={release}
		onpointerleave={release}
		onpointercancel={release}
		onclick={(e) => e.stopPropagation()}
		onkeydown={(e) => key(e, 1)}
	>
		+
	</button>
</div>

<style>
	.stepper {
		display: inline-grid;
		grid-template-columns: var(--tap) minmax(64px, auto) var(--tap);
		align-items: center;
		border: var(--border);
		border-radius: 999px;
		background: var(--paper);
		overflow: hidden;
		height: var(--tap);
	}

	.stepper.compact {
		grid-template-columns: var(--tap) minmax(48px, auto) var(--tap);
	}

	button {
		height: 100%;
		border: 0;
		background: transparent;
		font-size: 24px;
		font-weight: 600;
		line-height: 1;
	}

	button:active {
		background: var(--wash);
	}

	output {
		text-align: center;
		font-weight: 750;
		font-size: 17px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		padding: 0 4px;
	}
</style>
