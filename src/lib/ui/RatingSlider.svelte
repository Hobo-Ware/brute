<script lang="ts">
	import { RATINGS, type Rating } from '../model/types.ts';
	import { vibrate } from './feedback.ts';
	import { ratingLabel, ratingMeaning, t } from '../i18n/index.svelte.ts';

	interface Props {
		value: Rating | null;
		ondone: (rating: Rating | null) => void;
		rate: boolean;
	}

	let { value, ondone, rate }: Props = $props();

	let current = $derived<Rating | null>(value);
	let dragging = $state(false);
	let track: HTMLDivElement | undefined = $state();
	let pointer: number | null = null;

	const shown = $derived(current ?? 3);
	const at = (r: number) => `calc(26px + (100% - 52px) * ${(r - 1) / 4})`;

	function fromX(clientX: number): Rating {
		if (!track) return 3;
		const rect = track.getBoundingClientRect();
		const ratio = Math.min(1, Math.max(0, (clientX - rect.left - 26) / (rect.width - 52)));
		return (Math.round(ratio * 4) + 1) as Rating;
	}

	function set(r: Rating) {
		if (r !== current) vibrate(6);
		current = r;
	}

	function down(event: PointerEvent) {
		if (event.button !== 0) return;
		pointer = event.pointerId;
		dragging = true;
		track?.setPointerCapture(event.pointerId);
		set(fromX(event.clientX));
	}

	function move(event: PointerEvent) {
		if (!dragging || event.pointerId !== pointer) return;
		set(fromX(event.clientX));
	}

	function up(event: PointerEvent) {
		if (!dragging || event.pointerId !== pointer) return;
		dragging = false;
		pointer = null;
		set(fromX(event.clientX));
		ondone(current);
	}

	function cancel() {
		dragging = false;
		pointer = null;
	}

	function key(event: KeyboardEvent) {
		const now = current ?? 3;
		if (event.key === 'ArrowRight' || event.key === 'ArrowUp') set(Math.min(5, now + 1) as Rating);
		else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown')
			set(Math.max(1, now - 1) as Rating);
		else if (event.key === 'Home') set(1);
		else if (event.key === 'End') set(5);
		else if (event.key === 'Enter') ondone(current);
		else return;
		event.preventDefault();
	}
</script>

<div class="rating" class:unset={current === null} class:dragging>
	{#if rate}
		<p class="ask">{t('rating.ask')}</p>
		<div class="slider">
			<div class="bubble-lane" aria-hidden="true">
				<div class="bubble r{shown}" style:left={at(shown)}>
					{#key shown}
						<span class="word">{current === null ? t('rating.slide') : ratingLabel(shown)}</span>
					{/key}
				</div>
			</div>
			<div
				class="track"
				bind:this={track}
				role="slider"
				tabindex="0"
				aria-label={t('rating.slider')}
				aria-valuemin={1}
				aria-valuemax={5}
				aria-valuenow={current ?? undefined}
				aria-valuetext={current === null
					? t('rating.notRated')
					: `${ratingLabel(shown)}, ${ratingMeaning(shown)}`}
				onpointerdown={down}
				onpointermove={move}
				onpointerup={up}
				onpointercancel={cancel}
				onkeydown={key}
			>
				<div class="fill" style:width={`calc(${at(shown)} + 26px)`}></div>
				{#each RATINGS as r (r.value)}
					<span class="tick" style:left={at(r.value)}></span>
				{/each}
				<div class="thumb r{shown}" style:left={at(shown)}></div>
			</div>
			<div class="ends" aria-hidden="true">
				<span>PRRR</span>
				<span>GRRR</span>
			</div>
			<p class="meaning" aria-live="polite">
				{current === null ? t('rating.letGo') : ratingMeaning(shown)}
			</p>
		</div>
	{/if}
	<button type="button" class="stamp" onclick={() => ondone(rate ? current : null)}>
		<span>DONE!</span>
	</button>
</div>

<style>
	.rating {
		display: grid;
		gap: 12px;
		padding: 6px 0 2px;
		animation: pop-in 320ms var(--spring);
	}

	.ask {
		font-weight: 800;
		font-size: 15px;
		text-align: center;
	}

	.slider {
		display: grid;
		gap: 6px;
	}

	.bubble-lane {
		position: relative;
		height: 52px;
	}

	.bubble {
		position: absolute;
		bottom: 8px;
		translate: -50% 0;
		min-width: 92px;
		padding: 6px 14px;
		border: 2.5px solid var(--line);
		border-radius: 18px;
		background: var(--paper);
		text-align: center;
		box-shadow: 3px 3px 0 var(--line);
		transition:
			left 120ms var(--ease),
			background-color 160ms var(--ease);
	}

	.bubble::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: -10px;
		width: 14px;
		height: 14px;
		translate: -50% 0;
		rotate: 45deg;
		background: inherit;
		border-right: 2.5px solid var(--line);
		border-bottom: 2.5px solid var(--line);
	}

	.word {
		display: inline-block;
		font-weight: 900;
		font-size: 18px;
		letter-spacing: 0.02em;
		animation: wobble 460ms var(--spring);
		white-space: nowrap;
	}

	.unset .word {
		font-size: 15px;
	}

	.track {
		position: relative;
		height: 44px;
		border: 2.5px solid var(--line);
		border-radius: 999px;
		background: var(--wash);
		touch-action: none;
		cursor: grab;
	}

	.track:focus-visible {
		outline: 3px solid #3d6bff;
		outline-offset: 3px;
	}

	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 999px;
		background: linear-gradient(90deg, #b5e655, #ffc94a 50%, #ff7a6b);
		transition: width 120ms var(--ease);
	}

	.unset .fill {
		opacity: 0.25;
	}

	.tick {
		position: absolute;
		top: 50%;
		width: 6px;
		height: 6px;
		translate: -50% -50%;
		border-radius: 999px;
		background: var(--ink);
		opacity: 0.35;
	}

	.thumb {
		position: absolute;
		top: 50%;
		width: 52px;
		height: 52px;
		translate: -50% -50%;
		border: 3px solid var(--line);
		border-radius: 999px;
		background: var(--paper);
		box-shadow: 3px 3px 0 var(--line);
		transition:
			left 120ms var(--ease),
			scale 160ms var(--spring);
	}

	.dragging .thumb {
		scale: 1.12;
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

	.unset .bubble,
	.unset .thumb {
		background: var(--paper);
	}

	.ends {
		display: flex;
		justify-content: space-between;
		padding: 0 6px;
		font-size: 11px;
		font-weight: 900;
		letter-spacing: 0.08em;
		color: var(--ink-soft);
	}

	.meaning {
		min-height: 20px;
		text-align: center;
		font-size: 14px;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.stamp {
		justify-self: center;
		min-width: 200px;
		min-height: 64px;
		padding: 0 28px;
		border: 3px solid var(--line);
		border-radius: 16px;
		background: var(--accent);
		box-shadow: 5px 5px 0 var(--line);
		rotate: -3deg;
		font-size: 28px;
		font-weight: 900;
		letter-spacing: 0.06em;
		color: var(--ink);
		transition:
			transform 100ms var(--ease),
			box-shadow 100ms var(--ease);
		animation: stamp-in 600ms var(--spring) 120ms backwards;
	}

	.stamp:active {
		transform: translate(4px, 4px) scale(0.97);
		box-shadow: 1px 1px 0 var(--line);
	}

	.stamp span {
		display: inline-block;
		text-shadow: 2px 2px 0 rgb(255 255 255 / 0.55);
	}

	@keyframes pop-in {
		from {
			opacity: 0;
			transform: translateY(10px) scale(0.96);
		}
	}

	@keyframes wobble {
		0% {
			transform: scale(0.6) rotate(-8deg);
		}
		60% {
			transform: scale(1.15) rotate(3deg);
		}
	}

	@keyframes stamp-in {
		from {
			opacity: 0;
			transform: scale(1.6) rotate(8deg);
		}
	}
</style>
