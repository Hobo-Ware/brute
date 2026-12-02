<script lang="ts">
	import { trendShape, type TrendPoint } from '../body/phases.ts';

	interface Props {
		points: TrendPoint[];
		label?: string;
		tall?: boolean;
	}

	let { points, label, tall = false }: Props = $props();

	const width = 280;
	const height = $derived(tall ? 96 : 48);
	const shape = $derived(trendShape(points, width, height, 6));
	const last = $derived(shape.dots[shape.dots.length - 1]);
</script>

<svg
	class="trend"
	viewBox="0 0 {width} {height}"
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
>
	{#if shape.line}
		<path d={shape.line} />
	{/if}
	{#if last}
		<circle cx={last.x} cy={last.y} r="5" />
	{/if}
</svg>

<style>
	.trend {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
	}

	path {
		fill: none;
		stroke: var(--ink);
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	circle {
		fill: var(--accent);
		stroke: var(--ink);
		stroke-width: 2;
	}
</style>
