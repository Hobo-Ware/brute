<script lang="ts">
	import { phaseColor, phaseLength, smoothWeight, summarize, verdict } from '../body/phases.ts';
	import { t } from '../i18n/index.svelte.ts';
	import type { BodyDay, Phase } from '../model/types.ts';
	import {
		dateText,
		kcalText,
		kgNumber,
		kgText,
		lengthText,
		phaseName,
		rangeText,
		signedCm,
		signedKg,
		verdictText
	} from './bodyText.ts';
	import TrendLine from './TrendLine.svelte';

	interface Props {
		phase: Phase | null;
		rows: BodyDay[];
		target: number | null;
		today: string;
		onopen: () => void;
	}

	let { phase, rows, target, today, onopen }: Props = $props();

	const summary = $derived(summarize(rows));
	const result = $derived(verdict(summary, target));
	const trend = $derived(smoothWeight(rows));
	const title = $derived(phase ? phaseName(phase.kind) : t('me.before'));
	const range = $derived(
		phase
			? rangeText(phase, today)
			: rows.length
				? `${dateText(rows[0].date, today)} - ${dateText(rows[rows.length - 1].date, today)}`
				: ''
	);
</script>

<button
	type="button"
	class="card phase-card"
	style:--accent={phase ? phaseColor(phase.kind) : 'var(--line-soft)'}
	aria-label={t('me.card.open', { name: title, range })}
	onclick={onopen}
>
	<span class="head">
		<span class="title">{title}</span>
		<span class="sub">
			{range}
			{#if phase}<span aria-hidden="true">·</span> {lengthText(phaseLength(phase, today))}{/if}
		</span>
	</span>

	<span class="body">
		{#if rows.length === 0}
			<span class="muted">{t('me.card.noLogs')}</span>
		{:else}
			<span class="tiles">
				<span class="tile">
					<span class="eyebrow">{t('me.card.target')}</span>
					<span class="val">{target === null ? t('me.noTarget') : kcalText(target)}</span>
				</span>
				<span class="tile">
					<span class="eyebrow">{t('me.card.avg')}</span>
					<span class="val">{kcalText(summary.avgKcal)}</span>
				</span>
			</span>

			{#if summary.startWeightG !== null && summary.endWeightG !== null}
				<span class="tile wide">
					<span class="eyebrow">{t('me.card.weight')}</span>
					<span class="val">
						{kgNumber(summary.startWeightG)} → {kgText(summary.endWeightG)}
						{#if summary.weightChangeG !== null && summary.weighedDays > 1}
							<span class="delta">{signedKg(summary.weightChangeG)}</span>
						{/if}
					</span>
				</span>
			{/if}

			{#if summary.changes.length}
				<span class="tags">
					{#each summary.changes as change (change.id)}
						<span class="tag">{t(`measure.${change.id}`)} {signedCm(change.changeMm)}</span>
					{/each}
				</span>
			{/if}

			{#if result}
				<span class="verdict">{verdictText(result)}</span>
			{:else if target === null && phase}
				<span class="muted">{t('me.card.noTarget', { name: phaseName(phase.kind) })}</span>
			{:else if target !== null && summary.loggedDays < 3}
				<span class="muted">{t('me.card.needDays')}</span>
			{/if}

			{#if trend.length > 1}
				<TrendLine points={trend} />
			{/if}
		{/if}
	</span>
</button>

<style>
	.phase-card {
		display: grid;
		width: 100%;
		padding: 0;
		overflow: hidden;
		text-align: left;
		color: inherit;
		transition: transform 120ms var(--ease);
	}

	.phase-card:active {
		transform: scale(0.98);
	}

	.head {
		display: grid;
		gap: 2px;
		padding: 14px 18px;
		border-bottom: 2px solid var(--line);
		background: color-mix(in srgb, var(--accent) 28%, var(--paper));
	}

	.title {
		font-size: 20px;
		font-weight: 800;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
	}

	.sub {
		font-size: 14px;
		font-weight: 650;
		color: var(--ink-soft);
	}

	.body {
		display: grid;
		gap: 12px;
		padding: 14px 18px 16px;
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 8px;
	}

	.tile {
		display: grid;
		gap: 2px;
		padding: 10px;
		border-radius: var(--radius-sm);
		background: var(--wash);
		min-width: 0;
	}

	.val {
		font-weight: 800;
		font-size: 17px;
		font-variant-numeric: tabular-nums;
		overflow-wrap: anywhere;
	}

	.delta {
		display: inline-block;
		margin-left: 4px;
		font-size: 14px;
		color: var(--ink-soft);
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.tag {
		padding: 4px 10px;
		border: 1.5px solid var(--line);
		border-radius: 999px;
		background: var(--paper);
		font-size: 14px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
	}

	.verdict {
		font-weight: 750;
		font-size: 16px;
	}
</style>
