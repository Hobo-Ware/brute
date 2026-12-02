<script lang="ts">
	import { phaseColor } from '../body/phases.ts';
	import type { PhaseKind } from '../model/types.ts';
	import { phaseName } from './bodyText.ts';

	interface Props {
		kind: PhaseKind;
		big?: boolean;
	}

	let { kind, big = false }: Props = $props();
</script>

<span class="pill" class:big style:--accent={phaseColor(kind)}>{phaseName(kind)}</span>

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		max-width: 100%;
		min-height: 32px;
		padding: 2px 14px;
		border: var(--border);
		border-radius: 999px;
		background: var(--accent);
		color: var(--on-accent);
		font-weight: 800;
		font-size: 15px;
		overflow-wrap: anywhere;
	}

	.pill.big {
		min-height: 44px;
		padding: 4px 20px;
		font-size: 22px;
		letter-spacing: -0.01em;
	}
</style>
