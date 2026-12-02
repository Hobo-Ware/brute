<script lang="ts">
	import Sheet from './Sheet.svelte';
	import Stepper from './Stepper.svelte';
	import TargetFields from './TargetFields.svelte';
	import LibrarySheet from './LibrarySheet.svelte';
	import { app } from '../state/app.svelte.ts';
	import { MAX_REST_SEC, MIN_REST_SEC, REST_STEP_SEC, newTarget } from '../model/factory.ts';
	import { MUSCLES, type Card, type Exercise, type SideMode, type Straps } from '../model/types.ts';
	import { clock } from './format.ts';
	import { exerciseName, muscleLabel, sideLabel, t, type Key } from '../i18n/index.svelte.ts';

	interface Props {
		open: boolean;
		card: Card | null;
		inSuperset: boolean;
		onchange: () => void;
		onremove: () => void;
		onhistory: () => void;
	}

	let { open = $bindable(), card, inSuperset, onchange, onremove, onhistory }: Props = $props();
	let altPicker = $state(false);

	const exercise = $derived(app.exercise(card?.target?.exerciseId));
	const altExercise = $derived(app.exercise(card?.alternative?.exerciseId));
	const split = $derived(card?.target ? card.target.sideMode !== 'both' : false);

	const STRAPS: Straps[] = ['unset', 'with', 'without'];
	const STRAP_LABEL: Record<Straps, Key> = {
		unset: 'chip.straps',
		with: 'chip.withStraps',
		without: 'chip.noStraps'
	};
	const SIDES: SideMode[] = ['both', 'each_leg', 'each_arm'];

	function togglePriority() {
		if (!card) return;
		card.priority = !card.priority;
		const t = card.target;
		if (card.priority && t && t.repMin !== null && (t.repMax === null || t.repMax === t.repMin)) {
			t.repMax = t.repMin + 2;
		}
		onchange();
	}

	function pickAlternative(list: Exercise[]) {
		if (!card || !list[0]) return;
		card.alternative = newTarget(list[0], card.target?.sets.length);
		onchange();
	}
</script>

<Sheet bind:open title={exerciseName(exercise) ?? card?.openSlot?.label ?? t('editor.card')} tall>
	{#if card}
		<div class="editor">
			{#if card.openSlot}
				{@const openSlot = card.openSlot}
				<label class="field">
					<span>{t('editor.label')}</span>
					<input class="input" maxlength="40" bind:value={card.openSlot.label} {onchange} />
				</label>
				<fieldset>
					<legend class="eyebrow">{t('lib.muscle')}</legend>
					<div class="wrap">
						{#each MUSCLES as m (m.id)}
							<button
								type="button"
								class="chip"
								aria-pressed={card.openSlot.muscle === m.id}
								onclick={() => {
									openSlot.muscle = m.id;
									onchange();
								}}
							>
								{muscleLabel(m.id)}
							</button>
						{/each}
					</div>
				</fieldset>
				<p class="muted">{t('editor.openSlotNote')}</p>
			{:else if card.target && exercise}
				<section>
					<TargetFields target={card.target} {exercise} {onchange} priority={card.priority} />
				</section>
			{/if}

			<section class="group">
				{#if !inSuperset}
					<div class="row">
						<span class="label">{t('editor.restBetween')}</span>
						<Stepper
							label={t('editor.restBetweenLabel')}
							value={card.restBetweenSec}
							step={REST_STEP_SEC}
							min={MIN_REST_SEC}
							max={MAX_REST_SEC}
							format={(v: number | null) => clock(v ?? 0)}
							onchange={(v: number | null) => {
								card.restBetweenSec = v ?? MIN_REST_SEC;
								onchange();
							}}
						/>
					</div>
				{/if}
				<div class="row">
					<span class="label">
						{inSuperset ? t('editor.restAfterThis') : t('editor.restAfter')}
					</span>
					<Stepper
						label={t('editor.restAfterLabel')}
						value={card.restAfterSec}
						step={REST_STEP_SEC}
						min={MIN_REST_SEC}
						max={MAX_REST_SEC}
						format={(v: number | null) => clock(v ?? 0)}
						onchange={(v: number | null) => {
							card.restAfterSec = v ?? MIN_REST_SEC;
							onchange();
						}}
					/>
				</div>
			</section>

			<section class="group">
				<div class="wrap">
					{#if !card.openSlot}
						<button
							type="button"
							class="chip star"
							aria-pressed={card.priority}
							onclick={togglePriority}
						>
							{t('editor.priority')}
						</button>
						<button
							type="button"
							class="chip"
							aria-pressed={card.optional}
							onclick={() => {
								card.optional = !card.optional;
								onchange();
							}}
						>
							{t('editor.bonus')}
						</button>
					{/if}
					<button
						type="button"
						class="chip"
						aria-pressed={card.straps !== 'unset'}
						onclick={() => {
							card.straps = STRAPS[(STRAPS.indexOf(card.straps) + 1) % STRAPS.length];
							onchange();
						}}
					>
						{t(STRAP_LABEL[card.straps])}
					</button>
					<button
						type="button"
						class="chip"
						aria-pressed={card.belt}
						onclick={() => {
							card.belt = !card.belt;
							onchange();
						}}
					>
						{t('chip.belt')}
					</button>
					<button
						type="button"
						class="chip"
						aria-pressed={card.band}
						onclick={() => {
							card.band = !card.band;
							onchange();
						}}
					>
						{t('chip.band')}
					</button>
				</div>
			</section>

			{#if card.target}
				{@const target = card.target}
				<section class="group">
					<span class="eyebrow">{t('editor.sides')}</span>
					<div class="segmented" role="group" aria-label={t('editor.sides')}>
						{#each SIDES as side (side)}
							<button
								type="button"
								aria-pressed={card.target.sideMode === side}
								onclick={() => {
									target.sideMode = side;
									if (card.alternative) card.alternative.sideMode = side;
									onchange();
								}}
							>
								{sideLabel(side)}
							</button>
						{/each}
					</div>
					{#if split}
						<div class="segmented" role="group" aria-label={t('editor.lead')}>
							<button
								type="button"
								aria-pressed={card.leadSide === 'left'}
								onclick={() => {
									card.leadSide = 'left';
									onchange();
								}}
							>
								{t('editor.leftFirst')}
							</button>
							<button
								type="button"
								aria-pressed={card.leadSide === 'right'}
								onclick={() => {
									card.leadSide = 'right';
									onchange();
								}}
							>
								{t('editor.rightFirst')}
							</button>
						</div>
					{/if}
				</section>
			{/if}

			<label class="field">
				<span>{t('editor.note')}</span>
				<input
					class="input"
					maxlength="80"
					placeholder={t('editor.notePlaceholder')}
					bind:value={card.note}
					{onchange}
				/>
			</label>

			{#if card.target}
				<section class="group alt">
					<span class="eyebrow">{t('editor.alternative')}</span>
					{#if card.alternative && altExercise}
						<div class="alt-head">
							<strong>{exerciseName(altExercise)}</strong>
							<button
								type="button"
								class="btn ghost danger"
								onclick={() => {
									card.alternative = null;
									onchange();
								}}
							>
								{t('editor.remove')}
							</button>
						</div>
						<TargetFields target={card.alternative} exercise={altExercise} {onchange} />
					{:else}
						<button type="button" class="btn" onclick={() => (altPicker = true)}>
							{t('editor.addAlt')}
						</button>
					{/if}
				</section>
			{/if}

			<div class="actions">
				{#if card.target}
					<button type="button" class="btn" onclick={onhistory}>{t('editor.history')}</button>
				{/if}
				<button type="button" class="btn danger" onclick={onremove}>
					{t('editor.removeCard')}
				</button>
			</div>
		</div>
	{/if}
</Sheet>

<LibrarySheet
	bind:open={altPicker}
	title={t('lib.pickAlt')}
	multi={false}
	muscle={exercise?.muscle ?? null}
	onpick={pickAlternative}
/>

<style>
	.editor {
		display: grid;
		gap: 22px;
	}

	.group {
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
		min-width: 0;
		font-weight: 650;
	}

	.row > :global(.stepper) {
		flex: none;
	}

	.wrap {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.star[aria-pressed='true'] {
		background: #ffc94a;
		color: var(--ink);
	}

	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.segmented {
		display: grid;
		grid-auto-columns: 1fr;
		grid-auto-flow: column;
		border: var(--border);
		border-radius: 999px;
		overflow: hidden;
		background: var(--paper);
	}

	.segmented button {
		min-height: 44px;
		border: 0;
		background: none;
		font-weight: 650;
	}

	.segmented button + button {
		border-left: 2px solid var(--line);
	}

	.segmented button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}

	.alt {
		padding: 14px;
		border: 2px dashed var(--line);
		border-radius: var(--radius-sm);
	}

	.alt-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.actions {
		display: flex;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}
</style>
