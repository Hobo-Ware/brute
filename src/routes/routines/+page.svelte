<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { app } from '#lib/state/app.svelte.ts';
	import { t } from '#lib/i18n/index.svelte.ts';
	import LibrarySheet from '#lib/ui/LibrarySheet.svelte';
	import { phaseName } from '#lib/ui/bodyText.ts';
	import { phaseColor } from '#lib/body/phases.ts';
	import type { Routine } from '#lib/model/types.ts';

	let libraryOpen = $state(false);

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
	{#if app.currentPhase}
		<a
			class="focus"
			href={resolve('/me')}
			style:--accent={phaseColor(app.currentPhase.kind)}
			aria-label={t('routines.phase', { name: phaseName(app.currentPhase.kind) })}
		>
			<span class="eyebrow">{t('routines.focus')}</span>
			<span class="phase">{phaseName(app.currentPhase.kind)}</span>
			<span aria-hidden="true">→</span>
		</a>
	{/if}
</header>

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
		display: grid;
		justify-items: start;
		gap: 8px;
		min-height: 56px;
		margin-bottom: 16px;
	}

	.focus {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		max-width: 100%;
		min-height: 40px;
		padding: 4px 14px;
		border: var(--border);
		border-radius: 999px;
		background: var(--accent);
		color: var(--on-accent);
		font-size: 15px;
		text-decoration: none;
		transition: transform 120ms var(--ease);
	}

	.focus:active {
		transform: scale(0.96);
	}

	.focus .eyebrow {
		font-size: 11px;
		opacity: 0.75;
	}

	.phase {
		font-weight: 800;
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
