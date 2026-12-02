<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { app } from '#lib/state/app.svelte.ts';
	import { t } from '#lib/i18n/index.svelte.ts';
	import LibrarySheet from '#lib/ui/LibrarySheet.svelte';
	import PhasePill from '#lib/ui/PhasePill.svelte';
	import { phaseName } from '#lib/ui/bodyText.ts';
	import type { Routine } from '#lib/model/types.ts';

	let libraryOpen = $state(false);
	let bannerOpen = $state(readBannerState());

	function readBannerState(): boolean {
		try {
			return localStorage.getItem('brute.banner') !== 'closed';
		} catch {
			return true;
		}
	}

	function toggleBanner() {
		bannerOpen = !bannerOpen;
		try {
			localStorage.setItem('brute.banner', bannerOpen ? 'open' : 'closed');
		} catch {
			return;
		}
	}

	function summary(r: Routine): string {
		const cards = r.blocks.reduce((n, b) => n + b.cards.length, 0);
		const supersets = r.blocks.filter((b) => b.cards.length > 1).length;
		const parts = [t('routines.exercises', { count: cards })];
		if (supersets) parts.push(t('routines.supersets', { count: supersets }));
		return parts.join(' · ');
	}

	async function create() {
		const routine = app.createRoutine(t('routines.newName'));
		await goto(resolve(`/routine?id=${routine.id}`));
	}
</script>

<header class="top">
	<h1>{t('routines.title')}</h1>
</header>

{#if app.currentPhase}
	<a
		class="phase-link"
		href={resolve('/me')}
		aria-label={t('routines.phase', { name: phaseName(app.currentPhase.kind) })}
	>
		<PhasePill kind={app.currentPhase.kind} />
	</a>
{/if}

{#if app.goalBanner}
	<section class="banner" class:closed={!bannerOpen}>
		<button
			type="button"
			class="banner-toggle"
			aria-expanded={bannerOpen}
			onclick={toggleBanner}
			aria-label={bannerOpen ? t('routines.collapse') : t('routines.show')}
		>
			<span class="eyebrow">{t('routines.focus')}</span>
			<span class="chev" aria-hidden="true">▾</span>
		</button>
		{#if bannerOpen}
			<p class="banner-text">{app.goalBanner}</p>
		{/if}
	</section>
{/if}

<section class="list" aria-label={t('routines.list')}>
	{#each app.routines as routine (routine.id)}
		<a
			class="routine card"
			href={resolve(`/routine?id=${routine.id}`)}
			style:--accent={routine.color}
		>
			<span class="swatch" aria-hidden="true"></span>
			<span class="text">
				<span class="name">{routine.name || t('home.untitled')}</span>
				<span class="meta">{summary(routine)}</span>
			</span>
			<span class="go" aria-hidden="true">→</span>
		</a>
	{:else}
		<div class="empty card">
			<p class="big">{t('routines.emptyTitle')}</p>
			<p class="muted">
				{t('routines.emptyBody')}
			</p>
		</div>
	{/each}
	<button type="button" class="btn ink big" onclick={create}>
		{t('routines.new')}
	</button>
</section>

<section class="library">
	<h2>{t('library.title')}</h2>
	<button type="button" class="lib card" onclick={() => (libraryOpen = true)}>
		<span class="text">
			<span class="name">{t('library.count', { count: app.exercises.length })}</span>
			<span class="meta">{t('library.blurb')}</span>
		</span>
		<span class="go" aria-hidden="true">→</span>
	</button>
</section>

<LibrarySheet bind:open={libraryOpen} title={t('library.title')} browse multi={false} />

<style>
	.top {
		display: flex;
		align-items: center;
		min-height: 56px;
		margin-bottom: 12px;
	}

	.phase-link {
		display: flex;
		align-items: center;
		width: fit-content;
		max-width: 100%;
		min-height: 44px;
		margin: -6px 0 6px;
		text-decoration: none;
		color: inherit;
	}

	.banner {
		margin-bottom: 16px;
		padding: 4px 16px 14px;
		border: var(--border);
		border-radius: var(--radius);
		background: #fff1c7;
		box-shadow: var(--shadow);
	}

	.banner.closed {
		padding-bottom: 4px;
	}

	.banner-toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		min-height: 44px;
		border: 0;
		background: none;
		padding: 0;
	}

	.chev {
		font-size: 18px;
		transition: transform 200ms var(--ease);
	}

	.closed .chev {
		transform: rotate(-90deg);
	}

	.banner-text {
		font-weight: 650;
		font-size: 17px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.list {
		display: grid;
		gap: 12px;
	}

	.routine,
	.lib {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 76px;
		padding: 12px 16px;
		color: inherit;
		text-decoration: none;
		text-align: left;
		width: 100%;
		transition: transform 120ms var(--ease);
	}

	.routine:active,
	.lib:active {
		transform: scale(0.98);
	}

	.swatch {
		flex: none;
		width: 18px;
		align-self: stretch;
		border-radius: 999px;
		border: var(--border);
		background: var(--accent);
	}

	.text {
		display: grid;
		gap: 2px;
		flex: 1;
		min-width: 0;
	}

	.name {
		font-weight: 750;
		font-size: 18px;
		overflow-wrap: anywhere;
	}

	.meta {
		font-size: 14px;
		color: var(--ink-soft);
	}

	.go {
		font-size: 20px;
		font-weight: 700;
	}

	.empty {
		padding: 24px 18px;
		display: grid;
		gap: 6px;
		background: var(--wash);
		box-shadow: none;
		border-style: dashed;
	}

	.big {
		font-weight: 750;
		font-size: 18px;
	}

	.library {
		margin-top: 32px;
		display: grid;
		gap: 12px;
	}
</style>
