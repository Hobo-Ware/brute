<script lang="ts">
	import { app } from '../state/app.svelte.ts';
	import type { Card } from '../model/types.ts';
	import { cardChips, cardTitle, targetSummary } from './cardText.ts';
	import { exerciseName, t } from '../i18n/index.svelte.ts';

	interface Props {
		card: Card;
		lifted: boolean;
		snapTarget: boolean;
		onopen: () => void;
		onmenu: () => void;
	}

	let { card, lifted, snapTarget, onopen, onmenu }: Props = $props();
	const lookup = (id: string) => app.exercise(id);
	const exercise = $derived(app.exercise(card.target?.exerciseId));
	const altName = $derived(
		card.alternative ? exerciseName(app.exercise(card.alternative.exerciseId)) : null
	);
</script>

<article
	class="card bcard"
	class:lifted
	class:priority={card.priority}
	class:slot={!!card.openSlot}
>
	<button type="button" class="main" data-grab onclick={onopen}>
		<span class="title">
			{#if card.priority}<span class="star" aria-label={t('card.priority')}>★</span>{/if}
			<span class="name">{cardTitle(card, lookup)}</span>
		</span>
		<span class="summary">
			{#if card.target}
				{targetSummary(card.target, exercise)}
			{:else}
				{t('builder.pickDuring')}
			{/if}
		</span>
		{#if card.optional || cardChips(card).length || altName || card.note}
			<span class="tags">
				{#if card.optional}<span class="tag bonus">{t('card.bonus')}</span>{/if}
				{#each cardChips(card) as chip (chip)}<span class="tag">{chip}</span>{/each}
				{#if altName}<span class="tag alt">{t('builder.or', { name: altName })}</span>{/if}
			</span>
			{#if card.note}<span class="note">{card.note}</span>{/if}
		{/if}
	</button>
	<button
		type="button"
		class="icon-btn menu"
		aria-label={t('card.menu', { title: cardTitle(card, lookup) })}
		onclick={onmenu}
	>
		⋯
	</button>
	{#if snapTarget}
		<div class="snap" aria-hidden="true">{t('builder.snap')}</div>
	{/if}
</article>

<style>
	.bcard {
		position: relative;
		overflow: visible;
		border-left-width: 8px;
		border-left-color: var(--accent);
		display: flex;
		align-items: flex-start;
		gap: 4px;
		padding: 4px 4px 4px 0;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		touch-action: pan-y;
		transition:
			box-shadow 160ms var(--ease),
			background-color 160ms var(--ease);
	}

	.bcard.lifted {
		box-shadow: var(--shadow-lift);
	}

	.bcard.priority {
		box-shadow:
			var(--shadow),
			0 0 0 4px color-mix(in srgb, #ffc94a 55%, transparent);
	}

	.bcard.slot {
		border-style: dashed;
		background: var(--wash);
	}

	.main {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 4px;
		padding: 12px 4px 12px 16px;
		border: 0;
		background: none;
		text-align: left;
		min-height: 64px;
	}

	.title {
		display: flex;
		gap: 6px;
		align-items: baseline;
	}

	.name {
		font-weight: 750;
		font-size: 17px;
		overflow-wrap: anywhere;
	}

	.star {
		color: #c98a00;
		font-size: 17px;
	}

	.summary {
		font-weight: 600;
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-top: 2px;
	}

	.tag {
		font-size: 12px;
		font-weight: 700;
		padding: 2px 8px;
		border-radius: 999px;
		border: 1.5px solid var(--line);
		background: var(--bg);
	}

	.tag.bonus {
		background: var(--accent);
	}

	.tag.alt {
		border-style: dashed;
	}

	.note {
		font-size: 13px;
		color: var(--ink-soft);
		font-style: italic;
		overflow-wrap: anywhere;
	}

	.menu {
		margin-top: 8px;
	}

	.snap {
		position: absolute;
		left: 12px;
		right: 12px;
		bottom: -14px;
		height: 26px;
		display: grid;
		place-items: center;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--accent);
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		z-index: 2;
		animation: pop 200ms var(--spring);
	}

	@keyframes pop {
		from {
			transform: scale(0.6);
			opacity: 0;
		}
	}
</style>
