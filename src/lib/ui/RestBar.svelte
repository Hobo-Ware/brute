<script lang="ts">
	import { fade } from 'svelte/transition';
	import { clock } from './format.ts';
	import { reducedMotion } from './feedback.ts';
	import { t } from '../i18n/index.svelte.ts';

	interface Props {
		endsAt: number;
		startedAt: number;
		now: number;
		onshift: (seconds: number) => void;
		onskip: () => void;
		onfloat?: () => void;
	}

	let { endsAt, startedAt, now, onshift, onskip, onfloat }: Props = $props();

	const left = $derived(Math.max(0, (endsAt - now) / 1000));
	const total = $derived(Math.max(1, (endsAt - startedAt) / 1000));
	const ratio = $derived(Math.min(1, left / total));
</script>

<div
	class="rest"
	role="timer"
	aria-label={t('rest.timer')}
	in:fade={{ duration: reducedMotion() ? 0 : 160 }}
>
	<div class="bar" aria-hidden="true">
		<div class="fill" style:transform={`scaleX(${ratio})`}></div>
	</div>
	<div class="row">
		<span class="clock">
			<span class="label">{t('rest.label')}</span>
			<span class="time" data-testid="rest-left">{clock(left)}</span>
		</span>
		<button type="button" class="chip" onclick={() => onshift(-15)}>
			{t('rest.minus')}
		</button>
		<button type="button" class="chip" onclick={() => onshift(15)}>
			{t('rest.plus')}
		</button>
		{#if onfloat}
			<button type="button" class="chip float" onclick={onfloat} aria-label={t('rest.float')}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<rect x="3" y="5" width="18" height="14" rx="2" />
					<rect x="12" y="11" width="7" height="6" rx="1" class="inner" />
				</svg>
			</button>
		{/if}
		<button type="button" class="chip skip" onclick={onskip}>{t('rest.skip')}</button>
	</div>
</div>

<style>
	.rest {
		container-type: inline-size;
		display: grid;
		gap: 8px;
		padding: 10px 12px;
		border: 2px solid var(--line);
		border-radius: var(--radius-sm);
		background: var(--paper);
		box-shadow: var(--shadow);
	}

	.bar {
		height: 10px;
		border-radius: 999px;
		background: var(--wash);
		overflow: hidden;
	}

	.fill {
		height: 100%;
		background: var(--accent);
		transform-origin: left center;
		transition: transform 250ms linear;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.clock {
		flex: 1;
		min-width: 0;
		display: grid;
		line-height: 1.05;
	}

	.label {
		font-size: 11px;
		font-weight: 800;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-soft);
	}

	.time {
		font-size: 24px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
	}

	.chip {
		min-height: 48px;
		min-width: 44px;
		padding: 0 6px;
		justify-content: center;
	}

	.float {
		min-width: 44px;
		padding: 0;
	}

	.float svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linejoin: round;
	}

	.float .inner {
		fill: currentColor;
	}

	@container (max-width: 320px) {
		.row {
			gap: 3px;
		}

		.time {
			font-size: 21px;
		}

		.chip {
			min-width: 40px;
			padding: 0 4px;
		}

		.float {
			min-width: 40px;
		}
	}

	.skip {
		background: var(--ink);
		color: var(--bg);
	}
</style>
