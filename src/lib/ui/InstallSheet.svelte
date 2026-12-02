<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { install } from '../install/install.svelte.ts';
	import { t } from '../i18n/index.svelte.ts';
</script>

<Sheet bind:open={install.howToOpen} title={t('install.title')}>
	<ol class="steps">
		<li>
			<span class="n" aria-hidden="true">1</span>
			<span>{t('install.step1')}</span>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M12 15V3M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
			</svg>
		</li>
		<li><span class="n" aria-hidden="true">2</span><span>{t('install.step2')}</span></li>
		<li><span class="n" aria-hidden="true">3</span><span>{t('install.step3')}</span></li>
	</ol>
	<button type="button" class="btn primary big" onclick={() => (install.howToOpen = false)}>
		{t('install.gotIt')}
	</button>
</Sheet>

<style>
	.steps {
		list-style: none;
		margin: 4px 0 20px;
		padding: 0;
		display: grid;
		gap: 14px;
		font-size: 17px;
		font-weight: 600;
	}

	li {
		display: flex;
		align-items: center;
		gap: 12px;
	}

	.n {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		flex: none;
		border: var(--border);
		border-radius: 999px;
		background: var(--paper);
		font-weight: 900;
		font-size: 14px;
	}

	svg {
		width: 22px;
		height: 22px;
		flex: none;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
