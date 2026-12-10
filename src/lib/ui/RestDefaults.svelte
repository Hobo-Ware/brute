<script lang="ts">
	import Stepper from './Stepper.svelte';
	import { app } from '../state/app.svelte.ts';
	import { MAX_REST_SEC, MIN_REST_SEC, REST_STEP_SEC } from '../model/factory.ts';
	import { clock } from './format.ts';
	import { t } from '../i18n/index.svelte.ts';

	let confirmApply = $state(false);
	let applied = $state(false);

	function save(patch: { restBetweenSec?: number; restAfterSec?: number }) {
		app.saveSettings(patch);
		applied = false;
	}

	function applyAll() {
		app.applyRestToAll();
		confirmApply = false;
		applied = true;
	}
</script>

<section class="group">
	<span class="eyebrow">{t('menu.rest')}</span>
	<div class="row">
		<span class="label">{t('editor.restBetween')}</span>
		<Stepper
			label={t('editor.restBetweenLabel')}
			value={app.settings.restBetweenSec}
			step={REST_STEP_SEC}
			min={MIN_REST_SEC}
			max={MAX_REST_SEC}
			format={(v: number | null) => clock(v ?? 0)}
			onchange={(v: number | null) => save({ restBetweenSec: v ?? MIN_REST_SEC })}
		/>
	</div>
	<div class="row">
		<span class="label">{t('editor.restAfter')}</span>
		<Stepper
			label={t('editor.restAfterLabel')}
			value={app.settings.restAfterSec}
			step={REST_STEP_SEC}
			min={MIN_REST_SEC}
			max={MAX_REST_SEC}
			format={(v: number | null) => clock(v ?? 0)}
			onchange={(v: number | null) => save({ restAfterSec: v ?? MIN_REST_SEC })}
		/>
	</div>
	<p class="muted small">{t('menu.restHint')}</p>
	{#if confirmApply}
		<p class="small">{t('menu.restApplyAsk')}</p>
		<div class="pair">
			<button type="button" class="btn" onclick={() => (confirmApply = false)}>
				{t('menu.cancel')}
			</button>
			<button type="button" class="btn primary" onclick={applyAll}>
				{t('menu.restApplyYes')}
			</button>
		</div>
	{:else}
		<button
			type="button"
			class="btn"
			disabled={applied || app.routines.length === 0}
			onclick={() => (confirmApply = true)}
		>
			{applied ? t('menu.restApplied') : t('menu.restApply')}
		</button>
	{/if}
</section>

<style>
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

	.small {
		font-size: 13px;
		margin: 0;
	}

	.pair {
		display: flex;
		gap: 8px;
	}

	.pair > .btn {
		flex: 1 1 0;
		min-width: 0;
	}
</style>
