<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { app } from '../state/app.svelte.ts';
	import { exerciseName, ratingLabel, t } from '../i18n/index.svelte.ts';
	import { historyFor } from '../engine/history.ts';
	import { entryStarted, isSplit } from '../engine/progression.ts';
	import { RATINGS, type Card, type SetLog, type Target } from '../model/types.ts';
	import { formatKg, minutesText, secondsText, shortDate } from './format.ts';

	interface Props {
		open: boolean;
		card: Card | null;
		target: Target | null;
	}

	let { open = $bindable(), card, target }: Props = $props();

	const exercise = $derived(app.exercise(target?.exerciseId));
	const entries = $derived(
		card && target ? historyFor(card, target, app.progress).filter(entryStarted) : []
	);

	function setText(set: SetLog, split: boolean): string {
		const mode = exercise?.mode ?? 'weight_reps';
		if (mode === 'duration') return minutesText(set.minutes ?? 0);
		const kg = set.weightG ? t('fmt.kg', { n: formatKg(set.weightG) }) : '';
		const amount =
			mode === 'timed_hold'
				? secondsText(set.seconds ?? 0)
				: split
					? `${t('unit.left')}${set.repsLeft ?? 0} ${t('unit.right')}${set.repsRight ?? 0}`
					: `${set.reps ?? 0}`;
		return kg ? `${kg} × ${amount}` : amount;
	}
</script>

<Sheet bind:open title={t('history.title', { name: exerciseName(exercise) ?? '' })}>
	{#if entries.length === 0}
		<p class="muted empty">{t('history.empty')}</p>
	{:else}
		<ol class="list">
			{#each entries as entry (entry.sessionId + entry.at)}
				{@const rating = RATINGS.find((r) => r.value === entry.rating)}
				<li class="row">
					<div class="head">
						<strong>{shortDate(entry.date)}</strong>
						{#if rating}<span class="rating r{rating.value}">{ratingLabel(rating.value)}</span>{/if}
					</div>
					<div class="sets">
						{#each entry.sets as set, i (i)}
							<span class="set" class:skip={!set.doneAt}>
								{setText(set, isSplit(entry.target.sideMode))}
							</span>
						{/each}
					</div>
				</li>
			{/each}
		</ol>
	{/if}
</Sheet>

<style>
	.empty {
		padding: 24px 0;
		text-align: center;
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}

	.row {
		padding: 12px 14px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
		display: grid;
		gap: 8px;
	}

	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.rating {
		font-size: 13px;
		font-weight: 800;
		padding: 2px 10px;
		border-radius: 999px;
		border: 1.5px solid var(--line);
	}

	.r1 {
		background: #b5e655;
	}
	.r2 {
		background: #5fd3a8;
	}
	.r3 {
		background: #ffc94a;
	}
	.r4 {
		background: #ff9f43;
	}
	.r5 {
		background: #ff7a6b;
	}

	.sets {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.set {
		font-size: 14px;
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		padding: 4px 10px;
		border-radius: 10px;
		background: var(--wash);
	}

	.set.skip {
		opacity: 0.5;
		text-decoration: line-through;
	}
</style>
