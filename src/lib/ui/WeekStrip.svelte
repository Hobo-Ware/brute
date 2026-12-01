<script lang="ts">
	import { app } from '../state/app.svelte.ts';
	import { canDrag, canDrop, type DayInfo } from '../state/plan.ts';
	import { weekdayName } from '../i18n/dates.ts';
	import { t } from '../i18n/index.svelte.ts';
	import { LONG_PRESS_MS } from './sortable.svelte.ts';
	import { vibrate } from './feedback.ts';

	interface Props {
		days: DayInfo[];
		selected: string;
		onselect: (day: DayInfo) => void;
		onmove: (from: DayInfo, to: DayInfo) => void;
	}

	let { days, selected, onselect, onmove }: Props = $props();

	let dragFrom = $state<DayInfo | null>(null);
	let overDay = $state<string | null>(null);
	let offset = $state({ x: 0, y: 0 });
	let justDragged = false;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let start = { x: 0, y: 0 };
	let strip: HTMLDivElement | undefined = $state();

	function colorOf(id: string | null): string {
		return (id && app.routineMap.get(id)?.color) || '#E6E0D6';
	}

	function nameOf(id: string | null): string {
		return (id && app.routineMap.get(id)?.name) || '';
	}

	function dayLabel(day: DayInfo): string {
		const params = {
			wd: weekdayName(day.index, 'short'),
			n: Number(day.day.slice(8)),
			name: day.finished ? day.finished.routineName : nameOf(day.routineId)
		};
		if (day.finished) return t('strip.done', params);
		if (!day.routineId) return t('strip.rest', params);
		return t(day.missed ? 'strip.plannedMissed' : 'strip.planned', params);
	}

	function press(event: PointerEvent, day: DayInfo) {
		if (event.button !== 0 || !canDrag(day)) return;
		start = { x: event.clientX, y: event.clientY };
		window.addEventListener('pointermove', move, { passive: true });
		window.addEventListener('pointerup', up);
		window.addEventListener('pointercancel', cancel);
		timer = setTimeout(() => {
			dragFrom = day;
			offset = { x: 0, y: 0 };
			vibrate(12);
			document.addEventListener('touchmove', block, { passive: false });
		}, LONG_PRESS_MS);
	}

	function nearestDay(x: number, y: number): string | null {
		let best: string | null = null;
		let distance = Number.POSITIVE_INFINITY;
		for (const el of strip?.querySelectorAll<HTMLElement>('[data-day]') ?? []) {
			const rect = el.getBoundingClientRect();
			if (y < rect.top - 60 || y > rect.bottom + 60) continue;
			const d = Math.abs(x - (rect.left + rect.width / 2));
			if (d < distance) {
				distance = d;
				best = el.dataset.day ?? null;
			}
		}
		return best;
	}

	function block(event: TouchEvent) {
		if (dragFrom) event.preventDefault();
	}

	function move(event: PointerEvent) {
		if (!dragFrom) {
			if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) cleanup();
			return;
		}
		offset = { x: event.clientX - start.x, y: event.clientY - start.y };
		overDay = nearestDay(event.clientX, event.clientY);
	}

	function up() {
		const from = dragFrom;
		const to = days.find((d) => d.day === overDay);
		if (from) {
			justDragged = true;
			setTimeout(() => (justDragged = false), 50);
			if (to && canDrop(from, to)) {
				vibrate(10);
				onmove(from, to);
			}
		}
		cleanup();
	}

	function cancel() {
		cleanup();
	}

	function cleanup() {
		clearTimeout(timer);
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', up);
		window.removeEventListener('pointercancel', cancel);
		document.removeEventListener('touchmove', block);
		dragFrom = null;
		overDay = null;
	}

	function tap(day: DayInfo) {
		if (justDragged) return;
		onselect(day);
	}
</script>

<div
	class="strip"
	bind:this={strip}
	role="listbox"
	aria-label={t('strip.label')}
	class:dragging={!!dragFrom}
>
	{#each days as day (day.day)}
		{@const valid = dragFrom ? canDrop(dragFrom, day) : false}
		<button
			type="button"
			role="option"
			class="day"
			class:today={day.today}
			class:past={day.past}
			class:over={overDay === day.day && valid}
			class:target={valid}
			aria-selected={selected === day.day}
			aria-label={dayLabel(day)}
			data-day={day.day}
			onclick={() => tap(day)}
			onpointerdown={(e) => press(e, day)}
		>
			<span class="wd">{weekdayName(day.index, 'narrow')}</span>
			<span class="num">{Number(day.day.slice(8))}</span>
			<span class="slot">
				{#if day.finished}
					<span class="done" style:--accent={day.finished.color} aria-hidden="true">
						<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
					</span>
				{:else if day.routineId}
					<span
						class="pill"
						class:missed={day.missed}
						class:lifted={dragFrom?.day === day.day}
						style:--accent={colorOf(day.routineId)}
						style:translate={dragFrom?.day === day.day ? `${offset.x}px ${offset.y}px` : undefined}
						data-pill={day.day}
					>
						<span class="pill-text">{nameOf(day.routineId)}</span>
					</span>
					{#if day.missed}<span class="missed-label">{t('strip.missed')}</span>{/if}
				{:else if day.past}
					<span class="rest" aria-hidden="true"></span>
				{:else}
					<span class="plus" aria-hidden="true">
						<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
					</span>
				{/if}
			</span>
		</button>
	{/each}
</div>

<style>
	.strip {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 6px;
		touch-action: pan-y;
	}

	.day {
		display: grid;
		grid-template-rows: auto auto 1fr;
		justify-items: center;
		gap: 2px;
		min-width: 0;
		height: 168px;
		padding: 8px 2px 8px;
		border: 2px solid transparent;
		border-radius: 18px;
		background: transparent;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		transition:
			background-color 160ms var(--ease),
			border-color 160ms var(--ease);
	}

	.day[aria-selected='true'] {
		background: var(--paper);
		border-color: var(--line);
		box-shadow: var(--shadow);
	}

	.wd {
		font-size: 12px;
		font-weight: 800;
		color: var(--ink-soft);
	}

	.num {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border-radius: 999px;
		font-weight: 800;
		font-size: 15px;
		font-variant-numeric: tabular-nums;
	}

	.today .num {
		background: var(--ink);
		color: var(--bg);
	}

	.past .num,
	.past .wd {
		opacity: 0.55;
	}

	.slot {
		position: relative;
		display: grid;
		justify-items: center;
		align-content: start;
		gap: 4px;
		width: 100%;
		height: 100%;
		padding-top: 6px;
		min-height: 0;
	}

	.pill {
		display: flex;
		align-items: center;
		justify-content: center;
		width: min(100%, 38px);
		height: 92px;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: var(--accent);
		box-shadow: 2px 2px 0 var(--line);
		overflow: hidden;
		transition:
			scale 160ms var(--spring),
			box-shadow 160ms var(--ease);
	}

	.pill.lifted {
		position: relative;
		z-index: 40;
		scale: 1.08;
		box-shadow: var(--shadow-lift);
		pointer-events: none;
		transition: scale 160ms var(--spring);
	}

	.pill.missed {
		height: 72px;
		background: repeating-linear-gradient(
			-45deg,
			var(--accent),
			var(--accent) 6px,
			color-mix(in srgb, var(--accent) 55%, white) 6px,
			color-mix(in srgb, var(--accent) 55%, white) 12px
		);
	}

	.pill-text {
		writing-mode: vertical-rl;
		transform: rotate(180deg);
		font-size: 13px;
		font-weight: 800;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-height: 84px;
		color: var(--ink);
	}

	.missed-label {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.04em;
		color: var(--ink-soft);
		text-transform: uppercase;
	}

	.done {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--accent);
	}

	.done svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: var(--ink);
		stroke-width: 3.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.rest {
		width: 8px;
		height: 8px;
		border-radius: 999px;
		background: var(--line-soft);
		margin-top: 40px;
	}

	.plus {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		margin-top: 30px;
		border: 2px dashed var(--ink-faint);
		border-radius: 999px;
		color: var(--ink-faint);
		transition:
			color 160ms var(--ease),
			border-color 160ms var(--ease);
	}

	.plus svg {
		width: 14px;
		height: 14px;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		stroke-linecap: round;
	}

	@media (hover: hover) {
		.day:hover .plus {
			color: var(--ink);
			border-color: var(--ink);
		}
	}

	.dragging .day.target {
		border: 2px dashed var(--ink-faint);
	}

	.dragging .day.over {
		border: 2px solid var(--ink);
		background: color-mix(in srgb, var(--wash) 70%, white);
	}
</style>
