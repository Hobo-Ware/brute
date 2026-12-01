<script lang="ts">
	import { slide } from 'svelte/transition';
	import { app } from '../state/app.svelte.ts';
	import { suggestFor } from '../engine/history.ts';
	import { isSplit } from '../engine/progression.ts';
	import type { CardLog, Rating, SetLog, Side } from '../model/types.ts';
	import { DEFAULT_STEP_G } from '../model/types.ts';
	import { allSetsDone, isSkipped, logStarted, modeOf } from '../workout/flow.ts';
	import { cardChips, cardTitle } from './cardText.ts';
	import { formatKg, minutesText, secondsText } from './format.ts';
	import { badgeText, ratingLabel as ratingWord, t } from '../i18n/index.svelte.ts';
	import { reducedMotion } from './feedback.ts';
	import SetRow from './SetRow.svelte';
	import RatingSlider from './RatingSlider.svelte';

	interface Props {
		log: CardLog;
		letter: string | null;
		now: number;
		lifted: boolean;
		ontoggle: (set: number) => void;
		onhalf: (set: number, side: Side) => void;
		onchange: () => void;
		ondone: (rating: Rating | null, el: HTMLElement) => void;
		onreopen: () => void;
		onmenu: () => void;
		onpick: () => void;
		onstepdown: (weights: (number | null)[]) => void;
	}

	let {
		log,
		letter,
		now,
		lifted,
		ontoggle,
		onhalf,
		onchange,
		ondone,
		onreopen,
		onmenu,
		onpick,
		onstepdown
	}: Props = $props();

	let el: HTMLElement | undefined = $state();
	let expanded = $state<number | null>(null);

	const lookup = (id: string) => app.exercise(id);
	const target = $derived(log.card.target);
	const exercise = $derived(app.exercise(target?.exerciseId));
	const mode = $derived(modeOf(target, lookup));
	const split = $derived(!!target && isSplit(target.sideMode));
	const title = $derived(cardTitle(log.card, lookup));
	const done = $derived(log.completedAt !== null);
	const skipped = $derived(isSkipped(log));
	const ready = $derived(!done && allSetsDone(log));
	const suggestion = $derived(target ? suggestFor(log.card, target, app.progress) : null);
	const started = $derived(logStarted(log));
	const fold = $derived(reducedMotion() ? 0 : 320);

	function setText(s: SetLog): string {
		if (mode === 'duration') return minutesText(s.minutes ?? 0);
		if (mode === 'timed_hold') return secondsText(s.seconds ?? 0);
		const reps = split ? `${s.repsLeft ?? 0}/${s.repsRight ?? 0}` : `${s.reps ?? 0}`;
		return s.weightG
			? `${t('fmt.kg', { n: formatKg(s.weightG) })} × ${reps}`
			: `${reps} ${t('unit.reps')}`;
	}

	const stripText = $derived.by(() => {
		if (skipped) return t('card.skipped');
		const doneSets = log.sets.filter((s) => s.doneAt);
		if (!doneSets.length) return '';
		const texts = doneSets.map(setText);
		const same = texts.every((t) => t === texts[0]);
		return same && texts.length > 1 ? `${texts.length} × ${texts[0]}` : texts.join(', ');
	});

	const lastText = $derived.by(() => {
		const last = suggestion?.last;
		if (!last || !last.sets.some((s) => s.doneAt)) return '';
		const sets = last.sets.filter((s) => s.doneAt);
		if (mode === 'duration') return t('card.last', { text: minutesText(sets[0].minutes ?? 0) });
		if (mode === 'timed_hold')
			return t('card.last', { text: sets.map((s) => secondsText(s.seconds ?? 0)).join(', ') });
		if (mode === 'bodyweight_max')
			return t('card.last', {
				text: `${sets.map((s) => (split ? `${s.repsLeft ?? 0}/${s.repsRight ?? 0}` : (s.reps ?? 0))).join(', ')} ${t('unit.reps')}`
			});
		return '';
	});

	const ratingLabel = $derived(log.rating ? ratingWord(log.rating) : null);
</script>

<article
	bind:this={el}
	class="wcard"
	class:done
	class:skipped
	class:lifted
	class:grouped={!!letter}
	class:priority={log.card.priority}
	data-log={log.card.id}
	aria-label={title}
>
	{#if done}
		<button type="button" class="strip" aria-label={t('card.reopen', { title })} onclick={onreopen}>
			<span class="tick" aria-hidden="true">
				{#if skipped}
					<svg viewBox="0 0 24 24"><path d="M6 12h12" /></svg>
				{:else}
					<svg viewBox="0 0 24 24"><path class="draw" d="M5 12.5l4.5 4.5L19 7.5" /></svg>
				{/if}
			</span>
			<span class="strip-text">
				<strong>{title}</strong>
				{#if stripText}<span> · {stripText}</span>{/if}
			</span>
			{#if ratingLabel}<span class="rated">{ratingLabel}</span>{/if}
		</button>
		<button
			type="button"
			class="icon-btn menu strip-menu"
			aria-label={t('card.menu', { title })}
			onclick={onmenu}
		>
			⋯
		</button>
	{:else}
		<header class="head" data-grab>
			{#if letter}<span class="letter" aria-hidden="true">{letter}</span>{/if}
			<div class="titles">
				<h2>
					{#if log.card.priority}<span class="star" aria-label={t('card.priority')}>★</span>{/if}
					{title}
				</h2>
				{#if log.card.optional || cardChips(log.card).length}
					<div class="tags">
						{#if log.card.optional}<span class="tag bonus">{t('card.bonus')}</span>{/if}
						{#each cardChips(log.card) as chip (chip)}<span class="tag">{chip}</span>{/each}
					</div>
				{/if}
			</div>
			<button
				type="button"
				class="icon-btn menu"
				aria-label={t('card.menu', { title })}
				onclick={onmenu}
			>
				⋯
			</button>
		</header>
	{/if}

	{#if !done}
		<div class="body" transition:slide={{ duration: fold }}>
			{#if log.card.note}<p class="note">{log.card.note}</p>{/if}
			{#if suggestion?.badges.length || lastText}
				<ul class="badges">
					{#each suggestion?.badges ?? [] as badge (badge)}<li>{badgeText(badge)}</li>{/each}
					{#if lastText}<li class="last">{lastText}</li>{/if}
				</ul>
			{/if}
			{#if suggestion?.offerStepDownG && !started}
				{@const offer = suggestion.offerStepDownG}
				<button type="button" class="btn ghost stepdown" onclick={() => onstepdown(offer)}>
					{t('card.stepDown', { kg: formatKg(offer.find((w) => w) ?? 0) })}
				</button>
			{/if}

			{#if !target}
				<button type="button" class="btn primary pick" onclick={onpick}>
					{t('card.pick', { label: log.card.openSlot?.label || t('card.anExercise') })}
				</button>
			{:else}
				<div class="sets">
					{#each log.sets as set, i (i)}
						<SetRow
							{set}
							index={i}
							{mode}
							{split}
							leadSide={log.card.leadSide}
							stepG={exercise?.stepG ?? DEFAULT_STEP_G.barbell}
							expanded={expanded === i}
							{now}
							ontoggle={() => ontoggle(i)}
							onhalf={(side: Side) => onhalf(i, side)}
							{onchange}
							onexpand={() => (expanded = expanded === i ? null : i)}
						/>
					{/each}
				</div>
			{/if}

			{#if ready}
				<RatingSlider
					value={log.rating}
					rate={mode !== 'duration'}
					ondone={(r: Rating | null) => el && ondone(r, el)}
				/>
			{/if}
		</div>
	{/if}
</article>

<style>
	.wcard {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-width: 0;
		gap: 12px;
		padding: 14px;
		border: var(--border);
		border-radius: var(--radius);
		background: var(--paper);
		box-shadow: var(--shadow);
		transition:
			padding 320ms var(--ease),
			box-shadow 160ms var(--ease);
	}

	.wcard.grouped .head,
	.wcard.skipped .head {
		margin: 0;
		padding: 0;
		border-bottom: 0;
		border-radius: 0;
		background: none;
	}

	.wcard.lifted {
		box-shadow: var(--shadow-lift);
	}

	.wcard.done {
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0;
		padding: 0 4px 0 0;
		background: color-mix(in srgb, var(--accent) 22%, var(--paper));
	}

	.wcard.skipped {
		background: var(--wash);
	}

	.head {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: -14px -14px 0;
		padding: 10px 8px 10px 14px;
		border-bottom: 2px solid var(--line);
		border-radius: calc(var(--radius) - 2px) calc(var(--radius) - 2px) 0 0;
		background: color-mix(in srgb, var(--accent) 28%, var(--paper));
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
	}

	.letter {
		display: grid;
		place-items: center;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 10px;
		background: var(--accent);
		border: 2px solid var(--line);
		font-weight: 900;
	}

	.titles {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 6px;
	}

	h2 {
		font-size: 21px;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.star {
		color: #e0a100;
		margin-right: 2px;
	}

	.tags {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.tag {
		font-size: 12px;
		font-weight: 750;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--wash);
	}

	.tag.bonus {
		background: #ffe08a;
	}

	.menu {
		flex: none;
		margin: -8px -6px -8px 0;
		font-size: 22px;
		font-weight: 900;
	}

	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
	}

	.note {
		font-size: 14px;
		color: var(--ink-soft);
		overflow-wrap: anywhere;
	}

	.badges {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	.badges li {
		font-size: 13px;
		font-weight: 750;
		padding: 5px 10px;
		border-radius: 12px;
		background: color-mix(in srgb, var(--accent) 30%, var(--paper));
		border: 1.5px solid var(--line);
	}

	.badges li.last {
		background: var(--wash);
		border-color: var(--line-soft);
		color: var(--ink-soft);
	}

	.stepdown {
		justify-self: start;
		font-size: 14px;
	}

	.sets {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 8px;
	}

	.pick {
		width: 100%;
	}

	.strip {
		display: flex;
		align-items: center;
		gap: 10px;
		width: 100%;
		min-height: 52px;
		padding: 8px 14px 8px 10px;
		border: 0;
		background: transparent;
		text-align: left;
	}

	.tick {
		display: grid;
		place-items: center;
		flex: none;
		width: 32px;
		height: 32px;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--accent);
		animation: tick-in 700ms var(--spring) 200ms backwards;
	}

	.skipped .tick {
		background: var(--paper);
	}

	.tick svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: var(--ink);
		stroke-width: 3.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.draw {
		stroke-dasharray: 24;
		animation: draw 520ms var(--ease) 500ms backwards;
	}

	.strip-text {
		flex: 1;
		min-width: 0;
		font-size: 15px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.strip-text span {
		color: var(--ink-soft);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.rated {
		flex: none;
		font-size: 12px;
		font-weight: 900;
		padding: 3px 8px;
		border-radius: 999px;
		border: 1.5px solid var(--line);
		background: var(--paper);
	}

	@keyframes tick-in {
		from {
			transform: scale(0.3) rotate(-30deg);
			opacity: 0;
		}
	}

	@keyframes draw {
		from {
			stroke-dashoffset: 24;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.tick,
		.draw {
			animation: fade 150ms ease-out;
		}

		@keyframes fade {
			from {
				opacity: 0;
			}
		}
	}
</style>
