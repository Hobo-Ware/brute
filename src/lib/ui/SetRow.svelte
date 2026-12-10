<script lang="ts">
	import { onDestroy } from 'svelte';
	import Stepper from './Stepper.svelte';
	import type { Mode, SetLog, Side } from '../model/types.ts';
	import { clock, formatKg, minutesText, parseDecimal, secondsText } from './format.ts';
	import { t } from '../i18n/index.svelte.ts';
	import { vibrate } from './feedback.ts';

	interface Props {
		set: SetLog;
		index: number;
		mode: Mode;
		split: boolean;
		leadSide: Side;
		stepG: number;
		expanded: boolean;
		now: number;
		ontoggle: () => void;
		onhalf: (side: Side) => void;
		onchange: () => void;
		onexpand: () => void;
	}

	let {
		set,
		index,
		mode,
		split,
		leadSide,
		stepG,
		expanded,
		now,
		ontoggle,
		onhalf,
		onchange,
		onexpand
	}: Props = $props();

	function parseGrams(text: string): number | null {
		const kg = parseDecimal(text);
		return kg === null ? null : Math.round(kg * 1000);
	}

	function parseWhole(text: string): number | null {
		const n = parseDecimal(text);
		return n === null ? null : Math.round(n);
	}

	const sides = $derived<Side[]>(leadSide === 'left' ? ['left', 'right'] : ['right', 'left']);
	const done = $derived(set.doneAt !== null);
	const halfAt = $derived(set.leftDoneAt ?? set.rightDoneAt);
	const switching = $derived(split && !done && halfAt !== null);
	const kg = $derived(set.weightG ? t('fmt.kg', { n: formatKg(set.weightG) }) : '');

	let watchStart = $state<number | null>(null);
	let watchNow = $state(0);
	let watchTimer: ReturnType<typeof setInterval> | undefined;

	function startWatch() {
		watchStart = Date.now();
		watchNow = watchStart;
		vibrate(10);
		watchTimer = setInterval(() => (watchNow = Date.now()), 200);
	}

	function stopWatch() {
		if (watchStart === null) return;
		set.seconds = Math.max(1, Math.round((Date.now() - watchStart) / 1000));
		clearInterval(watchTimer);
		watchStart = null;
		onchange();
		if (!done) ontoggle();
	}

	onDestroy(() => clearInterval(watchTimer));

	function tap() {
		vibrate(done ? 5 : 15);
		ontoggle();
	}

	function half(side: Side) {
		vibrate(15);
		onhalf(side);
	}

	function value(): string {
		const reps = `${set.reps ?? 0} ${t('unit.reps')}`;
		if (mode === 'duration') return minutesText(set.minutes ?? 0);
		if (mode === 'timed_hold')
			return [kg, secondsText(set.seconds ?? 0)].filter(Boolean).join(' · ');
		if (mode === 'bodyweight_max') return [reps, kg && `+${kg}`].filter(Boolean).join(' · ');
		return kg ? `${kg} × ${set.reps ?? 0}` : reps;
	}

	function sideReps(side: Side): number | null {
		return side === 'left' ? set.repsLeft : set.repsRight;
	}
</script>

<div class="set" class:done class:expanded>
	{#if split}
		<div class="halves">
			<span class="num" aria-hidden="true">{index + 1}</span>
			{#each sides as side (side)}
				{@const halfDone = (side === 'left' ? set.leftDoneAt : set.rightDoneAt) !== null}
				<button
					type="button"
					class="half"
					class:filled={halfDone}
					aria-pressed={halfDone}
					aria-label={t('set.half', {
						n: index + 1,
						side: t(side === 'left' ? 'unit.leftWord' : 'unit.rightWord'),
						kg,
						reps: sideReps(side) ?? 0
					})}
					onclick={() => half(side)}
				>
					<span class="side">{t(side === 'left' ? 'unit.left' : 'unit.right')}</span>
					<span class="val">{sideReps(side) ?? 0}</span>
				</button>
			{/each}
			<button
				type="button"
				class="edit"
				aria-label={t('set.edit', { n: index + 1 })}
				aria-expanded={expanded}
				onclick={onexpand}
			>
				{#if kg}{kg}{:else}<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
					</svg>{/if}
			</button>
		</div>
		{#if switching && halfAt}
			<p class="switch">
				{t('set.switch', { time: clock((now - Date.parse(halfAt)) / 1000) })}
			</p>
		{/if}
	{:else}
		<div class="line">
			<button
				type="button"
				class="tap"
				class:filled={done}
				aria-pressed={done}
				aria-label={t('set.row', { n: index + 1, value: value() })}
				onclick={tap}
			>
				<span class="num" aria-hidden="true">{index + 1}</span>
				<span class="val">{value()}</span>
				<span class="check" aria-hidden="true">
					<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
				</span>
			</button>
			{#if mode === 'timed_hold' && !done}
				{#if watchStart === null}
					<button
						type="button"
						class="watch"
						aria-label={t('set.startHold', { n: index + 1 })}
						onclick={startWatch}
					>
						▶
					</button>
				{:else}
					<button
						type="button"
						class="watch running"
						aria-label={t('set.stopHold', { n: index + 1 })}
						onclick={stopWatch}
					>
						{Math.floor((watchNow - watchStart) / 1000)}s
					</button>
				{/if}
			{/if}
			<button
				type="button"
				class="edit"
				aria-label={t('set.edit', { n: index + 1 })}
				aria-expanded={expanded}
				onclick={onexpand}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
				</svg>
			</button>
		</div>
	{/if}

	{#if expanded}
		<div class="steppers">
			{#if mode !== 'duration'}
				<label class="st">
					<span>{mode === 'bodyweight_max' ? t('set.addedKg') : t('set.kg')}</span>
					<Stepper
						compact
						label={t('set.weightLabel', { n: index + 1 })}
						value={set.weightG}
						step={stepG}
						emptyBelowMin
						parse={parseGrams}
						format={(v: number | null) => (v ? formatKg(v) : '-')}
						onchange={(v: number | null) => {
							set.weightG = v;
							onchange();
						}}
					/>
				</label>
			{/if}
			{#if mode === 'duration'}
				<label class="st">
					<span>{t('set.min')}</span>
					<Stepper
						compact
						label={t('set.minutesLabel')}
						value={set.minutes}
						step={1}
						parse={parseWhole}
						min={1}
						max={300}
						onchange={(v: number | null) => {
							set.minutes = v;
							onchange();
						}}
					/>
				</label>
			{:else if mode === 'timed_hold'}
				<label class="st">
					<span>{t('set.seconds')}</span>
					<Stepper
						compact
						label={t('set.secondsLabel', { n: index + 1 })}
						value={set.seconds}
						step={5}
						parse={parseWhole}
						min={0}
						max={3600}
						onchange={(v: number | null) => {
							set.seconds = v;
							onchange();
						}}
					/>
				</label>
			{:else if split}
				{#each sides as side (side)}
					<label class="st">
						<span>{t(side === 'left' ? 'set.leftReps' : 'set.rightReps')}</span>
						<Stepper
							compact
							label={t(side === 'left' ? 'set.leftRepsLabel' : 'set.rightRepsLabel', {
								n: index + 1
							})}
							value={sideReps(side)}
							step={1}
							parse={parseWhole}
							min={0}
							max={200}
							onchange={(v: number | null) => {
								if (side === 'left') set.repsLeft = v;
								else set.repsRight = v;
								onchange();
							}}
						/>
					</label>
				{/each}
			{:else}
				<label class="st">
					<span>{t('set.reps')}</span>
					<Stepper
						compact
						label={t('set.repsLabel', { n: index + 1 })}
						value={set.reps}
						step={1}
						parse={parseWhole}
						min={0}
						max={200}
						onchange={(v: number | null) => {
							set.reps = v;
							onchange();
						}}
					/>
				</label>
			{/if}
		</div>
	{/if}
</div>

<style>
	.set {
		display: grid;
		gap: 8px;
	}

	.line,
	.halves {
		display: flex;
		gap: 6px;
		align-items: stretch;
	}

	.tap,
	.half {
		position: relative;
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 56px;
		padding: 0 14px;
		border: 2px solid var(--line);
		border-radius: 16px;
		background: var(--paper);
		overflow: hidden;
		isolation: isolate;
		text-align: left;
	}

	.tap::before,
	.half::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--accent);
		transform: scaleX(0);
		transform-origin: left center;
		transition: transform 320ms var(--ease);
	}

	.filled::before {
		transform: scaleX(1);
	}

	.num {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		flex: none;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--bg);
		font-size: 13px;
		font-weight: 800;
	}

	.halves .num {
		align-self: center;
	}

	.val {
		flex: 1;
		font-size: 18px;
		font-weight: 800;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.side {
		font-size: 13px;
		font-weight: 900;
		padding: 2px 7px;
		border-radius: 8px;
		background: var(--ink);
		color: var(--bg);
	}

	.check {
		display: grid;
		place-items: center;
		width: 28px;
		height: 28px;
		flex: none;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: var(--paper);
		transition: background-color 160ms var(--ease) 80ms;
	}

	.filled .check {
		background: var(--ink);
	}

	.check svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: var(--accent);
		stroke-width: 3.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		opacity: 0;
		transform: scale(0.4);
		transition:
			opacity 160ms var(--ease) 120ms,
			transform 260ms var(--spring) 120ms;
	}

	.filled .check svg {
		opacity: 1;
		transform: scale(1);
	}

	.edit,
	.watch {
		flex: none;
		min-width: 48px;
		padding: 0 8px;
		border: 2px solid var(--line);
		border-radius: 16px;
		background: var(--paper);
		font-weight: 800;
		font-size: 14px;
		color: var(--ink);
	}

	.edit svg {
		display: block;
		width: 20px;
		height: 20px;
		margin: auto;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	@media (hover: hover) {
		.edit:hover,
		.watch:hover {
			background: var(--wash);
		}
	}

	.edit[aria-expanded='true'] {
		border-color: var(--line);
		color: var(--ink);
		background: var(--wash);
	}

	.watch {
		border-color: var(--line);
		color: var(--ink);
		font-variant-numeric: tabular-nums;
		min-width: 56px;
	}

	.watch.running {
		background: #ffc94a;
	}

	.switch {
		font-size: 13px;
		font-weight: 650;
		color: var(--ink-soft);
		padding-left: 40px;
		font-variant-numeric: tabular-nums;
	}

	.steppers {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 12px;
		padding: 4px 0 6px 34px;
	}

	.st {
		display: grid;
		gap: 4px;
	}

	.st > span {
		font-size: 11px;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-soft);
	}

	@media (prefers-reduced-motion: reduce) {
		.tap::before,
		.half::before {
			transform: none;
			opacity: 0;
			transition: opacity 150ms ease-out;
		}

		.filled::before {
			opacity: 1;
		}
	}
</style>
