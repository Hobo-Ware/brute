<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import { afterNavigate, goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import TabBar from '#lib/ui/TabBar.svelte';
	import InstallSheet from '#lib/ui/InstallSheet.svelte';
	import { install } from '#lib/install/install.svelte.ts';
	import { loadFonts } from '#lib/ui/fonts.ts';
	import { applyWaitingUpdate, registerServiceWorker } from '#lib/ui/sw.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { cloud } from '#lib/state/cloud.svelte.ts';
	import { language, setLanguage } from '#lib/i18n/index.svelte.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	let ready = $state(false);

	const tabPaths: string[] = [resolve('/'), resolve('/routines'), resolve('/me')];
	const showTabs = $derived(tabPaths.includes(page.url.pathname));

	$effect(() => {
		document.documentElement.lang = language.current;
	});

	onMount(() => {
		install.watch();
		void Promise.all([loadFonts(), app.init()]).then(async () => {
			if (app.activeSession && app.settings.workoutOpen && page.url.pathname === resolve('/')) {
				await goto(resolve('/workout'), { replaceState: true });
			}
			if (app.settings.language) setLanguage(app.settings.language);
			void cloud.load();
			ready = true;
			rememberScreen();
			document.documentElement.dataset.ready = 'true';
		});
		registerServiceWorker(() => page.url.pathname === resolve('/workout'));
	});

	function rememberScreen() {
		const workoutOpen = page.url.pathname === resolve('/workout');
		if (app.settings.workoutOpen !== workoutOpen) app.saveSettings({ workoutOpen });
	}

	afterNavigate(() => {
		if (ready) rememberScreen();
		applyWaitingUpdate();
	});

	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((done) => {
			document.startViewTransition(async () => {
				done();
				await navigation.complete;
			});
		});
	});
</script>

{#if ready}
	<div class="shell" class:with-tabs={showTabs}>
		{@render children()}
	</div>
	{#if showTabs}
		<TabBar />
	{/if}
	<InstallSheet />
{/if}

<style>
	.shell {
		width: min(100%, var(--col));
		margin: 0 auto;
		min-height: 100dvh;
		padding: calc(16px + var(--safe-top)) 16px 32px;
	}

	.shell.with-tabs {
		padding-bottom: calc(var(--tabbar-h) + var(--safe-bottom) + 8px);
	}
</style>
