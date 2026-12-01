<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { app } from '../state/app.svelte.ts';
	import { t } from '../i18n/index.svelte.ts';

	interface Props {
		open: boolean;
		title: string;
		withScope?: boolean;
		allowRest?: boolean;
		onpick: (routineId: string | null, everyWeek: boolean) => void;
	}

	let { open = $bindable(), title, withScope = false, allowRest = false, onpick }: Props = $props();
	let everyWeek = $state(false);

	$effect(() => {
		if (open) everyWeek = false;
	});

	function pick(id: string | null) {
		onpick(id, everyWeek);
		open = false;
	}
</script>

<Sheet bind:open {title}>
	<div class="wrap">
		{#if withScope}
			<div class="segmented" role="group" aria-label={t('picker.repeat')}>
				<button type="button" aria-pressed={!everyWeek} onclick={() => (everyWeek = false)}>
					{t('picker.thisWeek')}
				</button>
				<button type="button" aria-pressed={everyWeek} onclick={() => (everyWeek = true)}>
					{t('picker.everyWeek')}
				</button>
			</div>
		{/if}
		{#each app.routines as routine (routine.id)}
			<button
				type="button"
				class="option"
				style:--accent={routine.color}
				onclick={() => pick(routine.id)}
			>
				<span class="dot" aria-hidden="true"></span>
				<span class="name">{routine.name || t('home.untitled')}</span>
			</button>
		{:else}
			<p class="muted">{t('picker.none')}</p>
		{/each}
		{#if allowRest}
			<button type="button" class="option rest" onclick={() => pick(null)}>
				<span class="dot" aria-hidden="true"></span>
				<span class="name">{t('picker.rest')}</span>
			</button>
		{/if}
	</div>
</Sheet>

<style>
	.wrap {
		display: grid;
		gap: 10px;
	}

	.segmented {
		display: grid;
		grid-template-columns: 1fr 1fr;
		border: var(--border);
		border-radius: 999px;
		overflow: hidden;
		background: var(--paper);
		margin-bottom: 6px;
	}

	.segmented button {
		min-height: 48px;
		border: 0;
		background: none;
		font-weight: 700;
	}

	.segmented button + button {
		border-left: 2px solid var(--line);
	}

	.segmented button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}

	.option {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 60px;
		padding: 0 16px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
		text-align: left;
		box-shadow: var(--shadow);
	}

	.option:active {
		transform: translate(2px, 2px);
		box-shadow: none;
	}

	.dot {
		width: 22px;
		height: 22px;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--accent);
		flex: none;
	}

	.rest .dot {
		background: var(--wash);
		border-style: dashed;
	}

	.name {
		font-weight: 750;
		font-size: 17px;
	}
</style>
