<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { t } from '../i18n/index.svelte.ts';

	const tabs = [
		{ href: resolve('/'), label: 'tab.week', icon: 'week' },
		{ href: resolve('/routines'), label: 'tab.routines', icon: 'routines' },
		{ href: resolve('/me'), label: 'tab.me', icon: 'me' }
	] as const;
</script>

<nav class="tabbar" aria-label={t('nav.main')}>
	<div class="bar">
		{#each tabs as tab (tab.href)}
			{@const current = page.url.pathname === tab.href}
			<a href={tab.href} class="tab" aria-current={current ? 'page' : undefined}>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					{#if tab.icon === 'week'}
						<rect x="3" y="5" width="18" height="16" rx="4" />
						<path d="M3 10h18M8 3v4M16 3v4" />
					{:else if tab.icon === 'routines'}
						<rect x="4" y="3" width="16" height="7" rx="3" />
						<rect x="4" y="14" width="16" height="7" rx="3" />
					{:else}
						<circle cx="12" cy="8" r="4" />
						<path d="M4.5 21c0-4.2 3.4-7 7.5-7s7.5 2.8 7.5 7" />
					{/if}
				</svg>
				<span>{t(tab.label)}</span>
			</a>
		{/each}
	</div>
</nav>

<style>
	.tabbar {
		position: fixed;
		left: 50%;
		bottom: 0;
		z-index: 20;
		width: min(100%, var(--col));
		height: calc(var(--tabbar-h) + var(--safe-bottom));
		padding: 6px 16px calc(10px + var(--safe-bottom));
		transform: translateX(-50%);
		background: linear-gradient(
			to top,
			var(--bg) 55%,
			color-mix(in srgb, var(--bg) 0%, transparent)
		);
		pointer-events: none;
		view-transition-name: tabbar;
	}

	.bar {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 4px;
		height: 100%;
		padding: 4px;
		border: var(--border);
		border-radius: 999px;
		background: var(--paper);
		box-shadow: var(--shadow);
		pointer-events: auto;
	}

	.tab {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-width: 0;
		border-radius: 999px;
		border: 2px solid transparent;
		font-weight: 750;
		font-size: 13px;
		line-height: 1.1;
		color: var(--ink-soft);
		text-decoration: none;
		transition:
			background-color 180ms var(--ease),
			color 180ms var(--ease);
	}

	@media (hover: hover) {
		.tab:not([aria-current='page']):hover {
			background: var(--wash);
			color: var(--ink);
		}
	}

	.tab[aria-current='page'] {
		background: var(--ink);
		color: var(--bg);
		border-color: var(--line);
	}

	svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
