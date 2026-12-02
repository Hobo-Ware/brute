<script lang="ts">
	import { fade } from 'svelte/transition';
	import { app } from '../state/app.svelte.ts';
	import { install } from '../install/install.svelte.ts';
	import { t } from '../i18n/index.svelte.ts';
	import { reducedMotion } from './feedback.ts';
</script>

{#if install.available && !app.settings.installHidden}
	<section
		class="install"
		aria-label={t('install.title')}
		in:fade={{ duration: reducedMotion() ? 0 : 180 }}
	>
		<span class="ic" aria-hidden="true">
			<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
		</span>
		<div class="text">
			<strong>{t('install.title')}</strong>
			<span>{t('install.hint')}</span>
		</div>
		<button type="button" class="go" onclick={() => install.install()}>
			{t('install.button')}
		</button>
		<button
			type="button"
			class="x"
			aria-label={t('install.notNow')}
			onclick={() => app.saveSettings({ installHidden: true })}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
		</button>
	</section>
{/if}

<style>
	.install {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px 12px;
		margin-bottom: 14px;
		padding: 12px 6px 14px 12px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
		box-shadow: var(--shadow);
	}

	.ic {
		align-self: start;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		flex: none;
		border: var(--border);
		border-radius: 12px;
		background: var(--accent);
	}

	svg {
		width: 20px;
		height: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.text {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: 1px;
		line-height: 1.25;
	}

	.text strong {
		font-size: 16px;
		font-weight: 800;
	}

	.text span {
		font-size: 13px;
		color: var(--ink-soft);
	}

	.go {
		grid-column: 2;
		grid-row: 2;
		justify-self: start;
		min-height: 40px;
		padding: 0 14px;
		border: var(--border);
		border-radius: 999px;
		background: var(--ink);
		color: var(--bg);
		font-weight: 800;
		font-size: 15px;
	}

	.x {
		grid-column: 3;
		grid-row: 1;
		align-self: start;
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		flex: none;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--ink-soft);
	}

	.x svg {
		width: 18px;
		height: 18px;
	}

	.x:active {
		background: var(--wash);
	}
</style>
