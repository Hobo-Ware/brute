<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	const tabs = [
		{ href: resolve('/'), label: 'This week', icon: 'week' },
		{ href: resolve('/routines'), label: 'Routines', icon: 'routines' }
	] as const;
</script>

<nav class="tabbar" aria-label="Main">
	{#each tabs as tab (tab.href)}
		{@const current = page.url.pathname === tab.href}
		<a href={tab.href} class="tab" aria-current={current ? 'page' : undefined}>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				{#if tab.icon === 'week'}
					<rect x="3" y="5" width="18" height="16" rx="4" />
					<path d="M3 10h18M8 3v4M16 3v4" />
				{:else}
					<rect x="4" y="3" width="16" height="7" rx="3" />
					<rect x="4" y="14" width="16" height="7" rx="3" />
				{/if}
			</svg>
			<span>{tab.label}</span>
		</a>
	{/each}
</nav>

<style>
	.tabbar {
		position: fixed;
		left: 50%;
		bottom: 0;
		z-index: 20;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		width: min(100%, var(--col));
		height: calc(var(--tabbar-h) + var(--safe-bottom));
		padding: 8px 16px calc(8px + var(--safe-bottom));
		transform: translateX(-50%);
		background: color-mix(in srgb, var(--bg) 88%, transparent);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border-top: 2px solid var(--line);
		view-transition-name: tabbar;
	}

	.tab {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		border-radius: 999px;
		border: 2px solid transparent;
		font-weight: 750;
		font-size: 15px;
		color: var(--ink-soft);
		text-decoration: none;
		transition:
			background-color 180ms var(--ease),
			color 180ms var(--ease);
	}

	.tab[aria-current='page'] {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--line);
	}

	svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
