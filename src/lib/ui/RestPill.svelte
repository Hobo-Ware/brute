<script lang="ts">
	import { clock } from './format.ts';
	import { t } from '../i18n/index.svelte.ts';

	interface Props {
		seconds: number;
		onedit: () => void;
		onlink?: () => void;
		superset?: boolean;
	}

	let { seconds, onedit, onlink, superset = false }: Props = $props();
</script>

<div class="pill-row" data-row>
	<div class="joint">
		<button
			type="button"
			class="part"
			onclick={onedit}
			aria-label={t(superset ? 'rest.pillSuperset' : 'rest.pill', { time: clock(seconds) })}
		>
			<span aria-hidden="true">⏱</span>
			<span>{clock(seconds)}</span>
		</button>
		{#if onlink}
			<span class="dot" aria-hidden="true"></span>
			<button type="button" class="part" onclick={onlink} aria-label={t('rest.link')}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path
						d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
					/>
				</svg>
			</button>
		{/if}
	</div>
</div>

<style>
	.pill-row {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 48px;
		position: relative;
	}

	.pill-row::before {
		content: '';
		position: absolute;
		left: 50%;
		top: 0;
		bottom: 0;
		border-left: 2px dashed var(--line-soft);
		z-index: -1;
	}

	.joint {
		display: inline-flex;
		align-items: center;
		height: 32px;
		border: 1.5px solid var(--line-soft);
		border-radius: 999px;
		background: var(--bg);
		color: var(--ink-soft);
	}

	.part {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 100%;
		padding: 0 12px;
		border: 0;
		border-radius: 999px;
		background: none;
		color: inherit;
		font-weight: 700;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
		transition: color 140ms var(--ease);
	}

	.part::after {
		content: '';
		position: absolute;
		inset: -8px 0;
	}

	.dot {
		width: 3px;
		height: 3px;
		border-radius: 999px;
		background: currentColor;
		opacity: 0.6;
	}

	.part:active {
		color: var(--ink);
		background: var(--wash);
	}

	@media (hover: hover) {
		.part:hover {
			color: var(--ink);
		}
	}

	svg {
		width: 16px;
		height: 16px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
	}
</style>
