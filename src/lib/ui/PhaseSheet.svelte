<script lang="ts">
	import { PHASE_KINDS, KCAL_BOUNDS, phaseColor } from '../body/phases.ts';
	import { app } from '../state/app.svelte.ts';
	import { localDay } from '../state/dates.ts';
	import { formatNumber, t } from '../i18n/index.svelte.ts';
	import type { PhaseKind } from '../model/types.ts';
	import { phaseName } from './bodyText.ts';
	import Sheet from './Sheet.svelte';
	import Stepper from './Stepper.svelte';

	interface Props {
		open: boolean;
	}

	let { open = $bindable() }: Props = $props();

	function choose(kind: PhaseKind) {
		app.choosePhase(kind, localDay(new Date()));
		open = false;
	}
</script>

<Sheet bind:open title={t('me.sheetTitle')}>
	<ul class="presets">
		{#each PHASE_KINDS as kind (kind)}
			{@const current = app.currentPhase?.kind === kind}
			<li class="preset card" class:current style:--accent={phaseColor(kind)}>
				<button type="button" class="choose" aria-pressed={current} onclick={() => choose(kind)}>
					<span class="swatch" aria-hidden="true"></span>
					<span class="name">{phaseName(kind)}</span>
					{#if current}<span class="mark">{t('me.current')}</span>{/if}
				</button>
				<div class="target">
					<span class="eyebrow">{t('me.targetUnit')}</span>
					<Stepper
						compact
						value={app.phaseTargets[kind]}
						step={KCAL_BOUNDS.step}
						min={KCAL_BOUNDS.min}
						max={KCAL_BOUNDS.max}
						emptyBelowMin
						label={t('me.targetFor', { name: phaseName(kind) })}
						format={(v: number | null) => (v === null ? '-' : formatNumber(v))}
						onchange={(v: number | null) => app.setPhaseTarget(kind, v)}
					/>
				</div>
			</li>
		{/each}
	</ul>
</Sheet>

<style>
	.presets {
		list-style: none;
		margin: 0;
		padding: 0 0 4px;
		display: grid;
		gap: 12px;
	}

	.preset {
		display: grid;
		overflow: hidden;
	}

	.preset.current {
		background: color-mix(in srgb, var(--accent) 28%, var(--paper));
	}

	.choose {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		padding: 8px 16px;
		border: 0;
		background: none;
		text-align: left;
	}

	.swatch {
		flex: none;
		width: 22px;
		height: 22px;
		border: var(--border);
		border-radius: 999px;
		background: var(--accent);
	}

	.name {
		flex: 1;
		min-width: 0;
		font-weight: 750;
		font-size: 18px;
		overflow-wrap: anywhere;
	}

	.mark {
		flex: none;
		padding: 2px 10px;
		border: 1.5px solid var(--line);
		border-radius: 999px;
		background: var(--paper);
		font-size: 12px;
		font-weight: 800;
		text-transform: uppercase;
	}

	.target :global(.stepper) {
		flex: none;
	}

	.target {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 0 16px 12px;
	}
</style>
