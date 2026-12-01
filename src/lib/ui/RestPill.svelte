<script lang="ts">
	import { clock } from './format.ts';

	interface Props {
		seconds: number;
		onedit: () => void;
		onlink?: () => void;
		superset?: boolean;
	}

	let { seconds, onedit, onlink, superset = false }: Props = $props();
</script>

<div class="pill-row" data-row>
	<button type="button" class="pill" onclick={onedit} aria-label={`Rest ${clock(seconds)}, change`}>
		<span aria-hidden="true">⏱</span>
		<span>{superset ? 'Rest after superset' : 'Rest'} {clock(seconds)}</span>
	</button>
	{#if onlink}
		<button type="button" class="link" onclick={onlink} aria-label="Link as superset">
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path
					d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"
				/>
			</svg>
		</button>
	{/if}
</div>

<style>
	.pill-row {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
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

	.pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-height: 36px;
		padding: 0 14px;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: var(--bg);
		font-weight: 700;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	.link {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border: 2px solid var(--line);
		border-radius: 999px;
		background: var(--bg);
	}

	.link:active,
	.pill:active {
		background: var(--wash);
	}

	svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
	}
</style>
