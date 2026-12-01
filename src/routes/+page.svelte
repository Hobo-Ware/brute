<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { app } from '#lib/state/app.svelte.ts';
	import { localDay, setOverride, setUsual, weekStart, WEEKDAY_LONG } from '#lib/state/dates.ts';
	import { canDrop, movePlan, weekView, type DayInfo } from '#lib/state/plan.ts';
	import { setsDone, volumeG } from '#lib/workout/flow.ts';
	import WeekStrip from '#lib/ui/WeekStrip.svelte';
	import RoutinePicker from '#lib/ui/RoutinePicker.svelte';
	import HomeMenu from '#lib/ui/HomeMenu.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { cardTitle, targetSummary } from '#lib/ui/cardText.ts';
	import { duration, shortDate, tonnes } from '#lib/ui/format.ts';

	let now = $state(new Date());
	let selected = $state(localDay(new Date()));
	let menuOpen = $state(false);
	let planOpen = $state(false);
	let startOpen = $state(false);
	let moveOpen = $state(false);

	onMount(() => {
		const tick = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(tick);
	});

	const week = $derived(weekStart(now));
	const days = $derived(weekView(app.schedule, app.sessions, now));
	const day = $derived(days.find((d) => d.day === selected) ?? days[0]);
	const routine = $derived(day.routineId ? app.routineMap.get(day.routineId) : undefined);
	const lookup = (id: string) => app.exercise(id);
	const range = $derived(
		`${shortDate(days[0].day).split(', ')[1] ?? ''} - ${shortDate(days[6].day).split(', ')[1] ?? ''}`
	);
	const reminder = $derived(app.exportReminderDue(now));

	function pickDay(d: DayInfo) {
		selected = d.day;
		if (!d.routineId && !d.finished && !d.past && app.routines.length > 0) planOpen = true;
	}

	function move(from: DayInfo, to: DayInfo) {
		if (movePlan(app.schedule, week, from, to)) {
			app.saveSchedule();
			selected = to.day;
		}
	}

	function plan(routineId: string | null, everyWeek: boolean) {
		if (everyWeek) setUsual(app.schedule, week, day.index, routineId);
		else setOverride(app.schedule, week, day.index, routineId);
		app.saveSchedule();
	}

	async function start(routineId: string) {
		const session = app.startSession(routineId);
		if (session) await goto(resolve('/workout'));
	}
</script>

<header class="top">
	<div>
		<h1>This week</h1>
		<p class="range muted">{range}</p>
	</div>
	<button type="button" class="icon-btn menu" aria-label="Menu" onclick={() => (menuOpen = true)}>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
	</button>
</header>

{#if app.activeSession}
	<a class="resume card" href={resolve('/workout')} style:--accent={app.activeSession.color}>
		<span class="eyebrow">Workout in progress</span>
		<strong>{app.activeSession.routineName}</strong>
		<span class="go" aria-hidden="true">Resume →</span>
	</a>
{/if}

{#if reminder}
	<button type="button" class="reminder" onclick={() => (menuOpen = true)}>
		It's been a while since your last backup. Export one from the menu.
	</button>
{/if}

<WeekStrip {days} {selected} onselect={pickDay} onmove={move} />

<section class="preview card" style:--accent={day.finished?.color ?? routine?.color ?? '#E6E0D6'}>
	<header class="ph">
		<span class="eyebrow">{WEEKDAY_LONG[day.index]}{day.today ? ' · today' : ''}</span>
		<h2>
			{#if day.finished}
				{day.finished.routineName}
			{:else if routine}
				{routine.name || 'Untitled routine'}
			{:else}
				Rest day
			{/if}
		</h2>
		{#if day.missed}<span class="badge">missed</span>{/if}
		{#if day.finished}<span class="badge done">done ✓</span>{/if}
	</header>

	{#if day.finished}
		{@const s = day.finished}
		<dl class="stats">
			<div>
				<dt>Time</dt>
				<dd>{duration(Date.parse(s.finishedAt ?? s.startedAt) - Date.parse(s.startedAt))}</dd>
			</div>
			<div>
				<dt>Sets</dt>
				<dd>{setsDone(s)}</dd>
			</div>
			<div>
				<dt>Volume</dt>
				<dd>
					{tonnes(volumeG(s, lookup)).split(' ')[0]}
					<small>{tonnes(volumeG(s, lookup)).split(' ')[1]}</small>
				</dd>
			</div>
		</dl>
		<a class="btn" href={resolve(`/summary?id=${s.id}`)}>See summary</a>
	{:else if routine}
		<ol class="exercises">
			{#each routine.blocks as block (block.id)}
				<li class:superset={block.cards.length > 1}>
					{#each block.cards as card (card.id)}
						<div class="ex">
							<span class="ex-name">{cardTitle(card, lookup)}</span>
							<span class="ex-meta">
								{card.target
									? targetSummary(card.target, app.exercise(card.target.exerciseId))
									: 'pick one'}
							</span>
						</div>
					{/each}
				</li>
			{:else}
				<li class="muted">This routine has no cards yet.</li>
			{/each}
		</ol>
		<button
			type="button"
			class="btn primary big"
			disabled={!!app.activeSession || routine.blocks.length === 0}
			onclick={() => start(routine.id)}
		>
			Start workout
		</button>
		<div class="row pair">
			{#if !day.past}
				<button type="button" class="btn" onclick={() => (planOpen = true)}>
					<span aria-hidden="true">⇄</span> Swap
				</button>
			{/if}
			{#if days.some((d) => canDrop(day, d))}
				<button type="button" class="btn" onclick={() => (moveOpen = true)}>
					<span aria-hidden="true">→</span> Move day
				</button>
			{/if}
		</div>
	{:else}
		<p class="muted">Nothing planned. Rest up, or pick something.</p>
		<div class="row">
			{#if !day.past}
				<button type="button" class="btn primary" onclick={() => (planOpen = true)}>
					Pick a routine
				</button>
			{/if}
		</div>
	{/if}
</section>

{#if app.routines.length > 0}
	<button
		type="button"
		class="other"
		disabled={!!app.activeSession}
		onclick={() => (startOpen = true)}
	>
		Start a different routine
	</button>
{/if}

<RoutinePicker
	bind:open={planOpen}
	title={`Plan ${WEEKDAY_LONG[day.index]}`}
	withScope
	allowRest={!!routine}
	onpick={plan}
/>
<RoutinePicker
	bind:open={startOpen}
	title="Start a workout"
	onpick={(id: string | null) => id && start(id)}
/>
<HomeMenu bind:open={menuOpen} />

<Sheet bind:open={moveOpen} title="Move to">
	<div class="moves">
		{#each days.filter((d) => canDrop(day, d)) as target (target.day)}
			<button
				type="button"
				class="btn"
				onclick={() => {
					move(day, target);
					moveOpen = false;
				}}
			>
				{WEEKDAY_LONG[target.index]}{target.routineId
					? ` (swap with ${app.routineMap.get(target.routineId)?.name ?? ''})`
					: ''}
			</button>
		{/each}
	</div>
</Sheet>

<style>
	.top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
		min-height: 56px;
		margin-bottom: 14px;
	}

	.range {
		margin-top: 4px;
		font-weight: 650;
	}

	.menu {
		border: var(--border);
		background: var(--paper);
		box-shadow: var(--shadow);
	}

	.menu svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.6;
		stroke-linecap: round;
	}

	.resume {
		display: grid;
		gap: 2px;
		padding: 14px 18px;
		margin-bottom: 14px;
		background: var(--accent);
		text-decoration: none;
		color: var(--ink);
	}

	.resume strong {
		font-size: 20px;
	}

	.go {
		font-weight: 800;
	}

	.reminder {
		width: 100%;
		margin-bottom: 14px;
		padding: 12px 14px;
		border: 2px dashed var(--line);
		border-radius: var(--radius-sm);
		background: var(--wash);
		text-align: left;
		font-size: 14px;
		font-weight: 600;
		color: var(--ink-soft);
	}

	.preview {
		margin-top: 16px;
		padding: 18px;
		display: grid;
		gap: 14px;
	}

	.ph {
		display: grid;
		gap: 2px;
		position: relative;
		margin: -18px -18px 0;
		padding: 14px 18px;
		border-bottom: 2px solid var(--line);
		border-radius: calc(var(--radius) - 2px) calc(var(--radius) - 2px) 0 0;
		background: color-mix(in srgb, var(--accent) 28%, var(--paper));
	}

	.ph h2 {
		font-size: 24px;
		overflow-wrap: anywhere;
		padding-right: 76px;
	}

	.badge {
		position: absolute;
		right: 18px;
		top: 14px;
		font-size: 12px;
		font-weight: 800;
		padding: 3px 10px;
		border-radius: 999px;
		border: 1.5px solid var(--line);
		background: var(--wash);
		text-transform: uppercase;
	}

	.badge.done {
		background: var(--accent);
	}

	.exercises {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.exercises li.superset {
		border-left: 4px solid var(--accent);
		padding-left: 10px;
		display: grid;
		gap: 6px;
	}

	.ex {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		align-items: baseline;
	}

	.ex-name {
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.ex-meta {
		flex: none;
		font-size: 14px;
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
	}

	.stats {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 8px;
		margin: 0;
	}

	.stats div {
		padding: 10px;
		border-radius: var(--radius-sm);
		background: var(--wash);
	}

	dt {
		font-size: 12px;
		font-weight: 800;
		text-transform: uppercase;
		color: var(--ink-soft);
	}

	dd {
		margin: 2px 0 0;
		font-weight: 800;
		font-size: 18px;
		white-space: nowrap;
	}

	dd small {
		font-size: 0.7em;
		font-weight: 800;
	}

	.row {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
	}

	.row:empty {
		display: none;
	}

	.pair > .btn {
		flex: 1 1 0;
		min-width: 0;
		white-space: nowrap;
	}

	.other {
		display: block;
		min-height: var(--tap);
		margin: 10px auto 0;
		padding: 0 16px;
		border: 0;
		background: none;
		font-weight: 800;
		font-size: 15px;
		color: var(--ink-soft);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-thickness: 2px;
	}

	.other:disabled {
		opacity: 0.45;
	}

	@media (hover: hover) {
		.other:hover:not(:disabled) {
			color: var(--ink);
		}
	}

	.moves {
		display: grid;
		gap: 10px;
	}
</style>
