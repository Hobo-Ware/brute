<script lang="ts">
	import Stepper from './Stepper.svelte';
	import { MAX_SETS } from '../model/factory.ts';
	import type { Exercise, Target } from '../model/types.ts';
	import { kgLabel } from './format.ts';
	import { t } from '../i18n/index.svelte.ts';

	interface Props {
		target: Target;
		exercise: Exercise;
		onchange: () => void;
		priority?: boolean;
	}

	let { target, exercise, onchange, priority = false }: Props = $props();

	const sameWeight = $derived(target.sets.every((s) => s.weightG === target.sets[0]?.weightG));
	let perSet = $state(false);
	const showPerSet = $derived(perSet || !sameWeight);
	const isRange = $derived(
		target.repMax !== null && target.repMin !== null && target.repMax !== target.repMin
	);
	const hasReps = $derived(exercise.mode === 'weight_reps' || exercise.mode === 'bodyweight_max');
	const hasWeight = $derived(exercise.mode !== 'duration');

	function setCount(n: number | null) {
		const count = Math.max(1, Math.min(MAX_SETS, n ?? 1));
		const last = target.sets[target.sets.length - 1] ?? { weightG: null };
		target.sets = Array.from({ length: count }, (_, i) => target.sets[i] ?? { ...last });
		onchange();
	}

	function setMin(v: number | null) {
		const min = Math.max(1, v ?? 1);
		const wasRange = isRange;
		target.repMin = min;
		if (!wasRange || (target.repMax ?? 0) < min) target.repMax = wasRange ? min + 1 : min;
		onchange();
	}

	function setMax(v: number | null) {
		target.repMax = Math.max((target.repMin ?? 1) + 1, v ?? 1);
		onchange();
	}

	function toggleRange() {
		const min = target.repMin ?? 10;
		target.repMax = isRange ? min : min + 2;
		onchange();
	}

	function setWeight(index: number | 'all', grams: number | null) {
		if (index === 'all') target.sets = target.sets.map(() => ({ weightG: grams }));
		else target.sets[index] = { weightG: grams };
		target.weightEditedAt = target.sets.some((s) => s.weightG !== null)
			? new Date().toISOString()
			: null;
		onchange();
	}
</script>

<div class="fields">
	{#if exercise.mode === 'duration'}
		<div class="row">
			<span class="label">{t('target.minutes')}</span>
			<Stepper
				label={t('target.minutesLabel')}
				value={target.minutes}
				step={1}
				min={1}
				max={240}
				onchange={(v: number | null) => {
					target.minutes = v;
					onchange();
				}}
			/>
		</div>
	{:else}
		<div class="row">
			<span class="label">{t('target.sets')}</span>
			<Stepper
				label={t('target.setsLabel')}
				value={target.sets.length}
				step={1}
				min={1}
				max={MAX_SETS}
				onchange={setCount}
			/>
		</div>
	{/if}

	{#if hasReps}
		<div class="row">
			<span class="label">{isRange ? t('target.repsFrom') : t('target.reps')}</span>
			<Stepper
				label={t('target.repsLabel')}
				value={target.repMin}
				step={1}
				min={1}
				max={100}
				onchange={setMin}
			/>
		</div>
		{#if isRange}
			<div class="row">
				<span class="label">{t('target.repsUpTo')}</span>
				<Stepper
					label={t('target.topRepsLabel')}
					value={target.repMax}
					step={1}
					min={2}
					max={100}
					onchange={setMax}
				/>
			</div>
		{/if}
		<button type="button" class="link" onclick={toggleRange} disabled={priority && isRange}>
			{isRange ? t('target.oneRep') : t('target.range')}
		</button>
	{/if}

	{#if hasWeight}
		{#if showPerSet}
			{#each target.sets as set, i (i)}
				<div class="row">
					<span class="label">{t('target.set', { n: i + 1 })}</span>
					<Stepper
						label={t('target.setWeightLabel', { n: i + 1 })}
						value={set.weightG}
						step={exercise.stepG}
						format={kgLabel}
						emptyBelowMin
						onchange={(g: number | null) => setWeight(i, g)}
					/>
				</div>
			{/each}
		{:else}
			<div class="row">
				<span class="label">
					{exercise.mode === 'bodyweight_max' ? t('target.addedKg') : t('target.weight')}
				</span>
				<Stepper
					label={t('target.weightLabel')}
					value={target.sets[0]?.weightG ?? null}
					step={exercise.stepG}
					format={kgLabel}
					emptyBelowMin
					onchange={(g: number | null) => setWeight('all', g)}
				/>
			</div>
		{/if}
		{#if target.sets.length > 1}
			<button
				type="button"
				class="link"
				onclick={() => {
					if (showPerSet) setWeight('all', target.sets[0]?.weightG ?? null);
					perSet = !showPerSet;
				}}
			>
				{showPerSet ? t('target.applyAll') : t('target.each')}
			</button>
		{/if}
	{/if}
</div>

<style>
	.fields {
		display: grid;
		gap: 10px;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.label {
		font-weight: 650;
	}

	.link {
		justify-self: start;
		min-height: 40px;
		border: 0;
		background: none;
		padding: 0;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
		color: var(--ink-soft);
	}
</style>
