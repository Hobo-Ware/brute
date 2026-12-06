<script lang="ts">
	import { fly } from 'svelte/transition';
	import type { MonthDay } from '../state/plan.ts';
	import { weekdayName } from '../i18n/dates.ts';
	import { dayLabel } from './dayLabel.ts';
	import { routineColor } from './routineLook.ts';
	import { swipe } from './swipe.ts';

	interface Props {
		days: MonthDay[];
		label: string;
		onpick: (day: MonthDay) => void;
		onswipe: (step: 1 | -1) => void;
		direction: number;
	}

	let { days, label, onpick, onswipe, direction }: Props = $props();

	const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
</script>

<div class="month card" use:swipe={{ onswipe }}>
	<div class="head" aria-hidden="true">
		{#each WEEKDAYS as index (index)}
			<span>{weekdayName(index, 'narrow')}</span>
		{/each}
	</div>
	{#key days.find((d) => d.inMonth)?.day}
		<div
			class="grid"
			role="group"
			aria-label={label}
			in:fly={{ x: direction * 40, duration: direction ? 200 : 0 }}
		>
			{#each days as day (day.day)}
				{#if day.inMonth}
					<button
						type="button"
						class="cell"
						class:today={day.today}
						aria-label={dayLabel(day)}
						data-day={day.day}
						onclick={() => onpick(day)}
					>
						<span class="num">{Number(day.day.slice(8))}</span>
						{#if day.finished}
							<span class="done" style:--accent={day.finished.color} aria-hidden="true">
								<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
							</span>
						{:else if day.missed}
							<span class="missed" style:--accent={routineColor(day.routineId)} aria-hidden="true"
							></span>
						{:else if day.routineId}
							<span class="planned" style:--accent={routineColor(day.routineId)} aria-hidden="true"
							></span>
						{/if}
					</button>
				{:else}
					<span class="cell outside" aria-hidden="true">
						<span class="num">{Number(day.day.slice(8))}</span>
					</span>
				{/if}
			{/each}
		</div>
	{/key}
</div>

<style>
	.month {
		padding: 12px 8px 8px;
		overflow: hidden;
		touch-action: pan-y;
	}

	.head,
	.grid {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
	}

	.head {
		padding-bottom: 6px;
		text-align: center;
		font-size: 12px;
		font-weight: 800;
		color: var(--ink-soft);
	}

	.cell {
		display: grid;
		grid-template-rows: 28px 18px;
		justify-items: center;
		align-items: center;
		gap: 4px;
		min-width: 0;
		height: 60px;
		padding: 4px 0;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		user-select: none;
		-webkit-user-select: none;
	}

	.num {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		border-radius: 999px;
		font-size: 14px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
	}

	.today .num {
		background: var(--ink);
		color: var(--bg);
	}

	.outside .num {
		color: var(--ink-faint);
		opacity: 0.5;
	}

	.done {
		display: grid;
		place-items: center;
		width: 18px;
		height: 18px;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: var(--accent);
	}

	.done svg {
		width: 10px;
		height: 10px;
		fill: none;
		stroke: var(--ink);
		stroke-width: 4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.planned {
		width: 10px;
		height: 10px;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: var(--accent);
	}

	.missed {
		width: 18px;
		height: 18px;
		border: 2px dashed var(--line);
		border-radius: 999px;
		background: repeating-linear-gradient(
			-45deg,
			var(--accent),
			var(--accent) 3px,
			var(--paper) 3px,
			var(--paper) 6px
		);
	}

	@media (hover: hover) {
		.cell:not(.outside):hover {
			background: var(--wash);
		}
	}

	.cell:not(.outside):active {
		background: var(--wash);
	}
</style>
