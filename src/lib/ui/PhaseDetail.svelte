<script lang="ts">
	import { smoothWeight, weeklyGroups } from '../body/phases.ts';
	import { dayMonth, shortDate } from '../i18n/dates.ts';
	import { t } from '../i18n/index.svelte.ts';
	import type { BodyDay } from '../model/types.ts';
	import { kcalText, kgText } from './bodyText.ts';
	import TrendLine from './TrendLine.svelte';

	interface Props {
		rows: BodyDay[];
		color: string;
	}

	let { rows, color }: Props = $props();

	let openWeek = $state<string | null>(null);

	const weeks = $derived(weeklyGroups(rows).reverse());
	const trend = $derived(smoothWeight(rows));
</script>

<div class="detail" style:--accent={color}>
	{#if trend.length > 1}
		<div class="trend card">
			<TrendLine points={trend} label={t('me.detail.trend')} tall />
		</div>
	{/if}

	<h3 class="eyebrow">{t('me.detail.weeks')}</h3>
	<ul class="weeks">
		{#each weeks as week (week.weekStart)}
			{@const last = week.days[week.days.length - 1].date}
			{@const open = openWeek === week.weekStart}
			<li class="week" class:open>
				<button
					type="button"
					class="week-row"
					aria-expanded={open}
					onclick={() => (openWeek = open ? null : week.weekStart)}
				>
					<span class="range">{dayMonth(week.weekStart)} - {dayMonth(last)}</span>
					<span class="figures">
						<span>{kcalText(week.avgKcal)}</span>
						<span>{kgText(week.avgWeightG)}</span>
					</span>
					<span class="logged">{t('me.week.logged', { count: week.loggedDays })}</span>
				</button>
				{#if open}
					<ul class="days">
						{#each [...week.days].reverse() as day (day.date)}
							<li class="day">
								<span class="date">{shortDate(day.date)}</span>
								<span>{kcalText(day.kcal)}</span>
								<span>{kgText(day.weightG)}</span>
							</li>
						{/each}
					</ul>
				{/if}
			</li>
		{/each}
	</ul>
</div>

<style>
	.detail {
		display: grid;
		gap: 12px;
		padding-bottom: 8px;
	}

	.trend {
		padding: 16px;
		background: color-mix(in srgb, var(--accent) 28%, var(--paper));
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.weeks {
		display: grid;
		gap: 10px;
	}

	.week {
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
		overflow: hidden;
	}

	.week-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 2px 12px;
		width: 100%;
		min-height: 64px;
		padding: 10px 14px;
		border: 0;
		background: none;
		text-align: left;
	}

	.range {
		grid-column: 1 / -1;
		font-weight: 800;
		white-space: nowrap;
	}

	.figures {
		grid-row: 2;
		grid-column: 2;
		display: flex;
		gap: 10px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	.logged {
		grid-row: 2;
		grid-column: 1;
		align-self: center;
		font-size: 14px;
		color: var(--ink-soft);
	}

	.open .week-row {
		background: color-mix(in srgb, var(--accent) 28%, var(--paper));
	}

	.days {
		display: grid;
		border-top: 2px solid var(--line-soft);
	}

	.day {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto auto;
		gap: 12px;
		padding: 10px 14px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}

	.day + .day {
		border-top: 1px solid var(--line-soft);
	}

	.date {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.day span:not(.date) {
		white-space: nowrap;
		text-align: right;
	}
</style>
