<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { app } from '#lib/state/app.svelte.ts';
	import { badgeText, ratingLabel, t } from '#lib/i18n/index.svelte.ts';
	import { suggestFor } from '#lib/engine/history.ts';
	import { applyOrder, logStarted, orderChanged, setsDone, volumeG } from '#lib/workout/flow.ts';
	import { cardTitle } from '#lib/ui/cardText.ts';
	import { duration, tonnesParts } from '#lib/ui/format.ts';
	import { burst } from '#lib/ui/feedback.ts';

	const id = $derived(page.url.searchParams.get('id'));
	const session = $derived(app.sessions.find((s) => s.id === id && s.finishedAt));
	const routine = $derived(session ? app.routineMap.get(session.routineId) : undefined);
	const lookup = (exerciseId: string) => app.exercise(exerciseId);
	let orderKept = $state(false);
	let confirmDelete = $state(false);

	const logs = $derived(session ? session.blocks.flatMap((b) => b.logs) : []);
	const upgrades = $derived(
		logs.flatMap((log) => {
			const target = log.card.target;
			if (!target || !logStarted(log)) return [];
			const badges = (suggestFor(log.card, target, app.progress)?.badges ?? []).filter((b) =>
				b.startsWith('✨')
			);
			return badges.map((badge) => ({ name: cardTitle(log.card, lookup), badge }));
		})
	);
	const volume = $derived(session ? tonnesParts(volumeG(session, lookup)) : ['', '']);
	const elapsedMs = $derived(
		session
			? Date.parse(session.finishedAt ?? session.startedAt) - Date.parse(session.startedAt)
			: 0
	);
	const canKeepOrder = $derived(!!session && !!routine && orderChanged(session, routine));

	onMount(() => {
		if (session) burst(session.color, { x: 0.5, y: 0.3 });
	});

	function keepOrder() {
		if (!session || !routine) return;
		applyOrder($state.snapshot(session), routine);
		app.saveRoutine(routine);
		orderKept = true;
	}

	async function deleteWorkout() {
		if (!session) return;
		const sessionId = session.id;
		await goto(resolve('/'), { replaceState: true });
		app.deleteFinishedSession(sessionId);
	}
</script>

{#if !session}
	<div class="empty">
		<h1>{t('summary.nothing')}</h1>
		<a class="btn primary" href={resolve('/')}>{t('summary.home')}</a>
	</div>
{:else}
	<div class="summary" style:--accent={session.color}>
		<header class="hero">
			<span class="eyebrow">{t('summary.eyebrow')}</span>
			<h1>{session.routineName || t('summary.workout')}</h1>
			<p class="cheer">{t('summary.cheer')}</p>
		</header>

		<dl class="stats">
			<div>
				<dt>{t('stat.time')}</dt>
				<dd>{duration(elapsedMs)}</dd>
			</div>
			<div>
				<dt>{t('stat.sets')}</dt>
				<dd>{setsDone(session)}</dd>
			</div>
			<div>
				<dt>{t('stat.volume')}</dt>
				<dd>
					{volume[0]}
					<small>{volume[1]}</small>
				</dd>
			</div>
		</dl>

		<section class="card block">
			<h2>{t('summary.unlocked')}</h2>
			{#if upgrades.length}
				<ul class="upgrades">
					{#each upgrades as u (u.name + u.badge)}
						<li><strong>{u.name}</strong> <span>{badgeText(u.badge)}</span></li>
					{/each}
				</ul>
			{:else}
				<p class="muted">{t('summary.noUpgrades')}</p>
			{/if}
		</section>

		<section class="card block">
			<h2>{t('summary.cards')}</h2>
			<ul class="logs">
				{#each logs as log (log.card.id)}
					{@const done = log.sets.filter((s) => s.doneAt).length}
					<li class:skipped={!logStarted(log)}>
						<span class="name">{cardTitle(log.card, lookup)}</span>
						<span class="meta">
							{logStarted(log)
								? t('summary.setsDone', { done, total: log.sets.length })
								: t('summary.skipped')}
							{#if log.rating}· {ratingLabel(log.rating)}{/if}
						</span>
					</li>
				{/each}
			</ul>
		</section>

		{#if canKeepOrder || orderKept}
			<button type="button" class="btn" disabled={orderKept} onclick={keepOrder}>
				{orderKept ? t('summary.orderSaved') : t('summary.keepOrder')}
			</button>
		{/if}

		<a class="btn primary big" href={resolve('/')}>{t('summary.back')}</a>

		{#if confirmDelete}
			<p>{t('summary.deleteAsk')}</p>
			<div class="row-actions">
				<button type="button" class="btn" onclick={() => (confirmDelete = false)}>
					{t('summary.keep')}
				</button>
				<button type="button" class="btn danger" onclick={deleteWorkout}>
					{t('summary.delete')}
				</button>
			</div>
		{:else}
			<button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>
				{t('summary.deleteWorkout')}
			</button>
		{/if}
	</div>
{/if}

<style>
	.empty,
	.summary {
		display: grid;
		gap: 14px;
		padding-top: 12px;
	}

	.hero {
		display: grid;
		gap: 4px;
		padding: 22px 18px;
		border: var(--border);
		border-radius: var(--radius);
		background: var(--accent);
		box-shadow: var(--shadow);
	}

	.hero h1 {
		font-size: 30px;
		overflow-wrap: anywhere;
	}

	.cheer {
		font-weight: 650;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 8px;
		margin: 0;
	}

	.stats div {
		padding: 12px 10px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
	}

	dt {
		font-size: 12px;
		font-weight: 800;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	dd {
		margin: 2px 0 0;
		font-weight: 900;
		font-size: 20px;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}

	dd small {
		font-size: 0.7em;
		font-weight: 800;
	}

	.block {
		display: grid;
		gap: 10px;
		padding: 16px;
	}

	h2 {
		font-size: 18px;
	}

	.upgrades,
	.logs {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.upgrades li {
		display: grid;
		gap: 2px;
		padding: 10px 12px;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--accent) 25%, var(--paper));
	}

	.upgrades span {
		font-weight: 700;
	}

	.logs li {
		display: flex;
		justify-content: space-between;
		gap: 10px;
	}

	.logs .name {
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.logs .meta {
		flex: none;
		color: var(--ink-soft);
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	.logs li.skipped {
		opacity: 0.6;
	}

	.row-actions {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
</style>
