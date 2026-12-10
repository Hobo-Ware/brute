<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { app } from '#lib/state/app.svelte.ts';
	import {
		addDays,
		firstOfMonth,
		localDay,
		parseDay,
		setOverride,
		setUsual,
		weekOffset,
		weekStart
	} from '#lib/state/dates.ts';
	import { monthName, weekdayName } from '#lib/i18n/dates.ts';
	import { cap, t } from '#lib/i18n/index.svelte.ts';
	import {
		canDrop,
		monthView,
		movePlan,
		weekView,
		type DayInfo,
		type MonthDay
	} from '#lib/state/plan.ts';
	import { setsDone, volumeG } from '#lib/workout/flow.ts';
	import WeekStrip from '#lib/ui/WeekStrip.svelte';
	import MonthGrid from '#lib/ui/MonthGrid.svelte';
	import RoutinePicker from '#lib/ui/RoutinePicker.svelte';
	import HomeMenu from '#lib/ui/HomeMenu.svelte';
	import InstallCard from '#lib/ui/InstallCard.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import { cardTitle, targetSummary } from '#lib/ui/cardText.ts';
	import { dayMonth, duration, tonnesParts } from '#lib/ui/format.ts';

	type View = 'week' | 'month';
	const VIEWS: View[] = ['week', 'month'];
	const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

	function initialAt(): string | null {
		const at = page.url.searchParams.get('at');
		return at && DAY_PATTERN.test(at) ? at : null;
	}

	let now = $state(new Date());

	function isCurrent(of: View, d: Date): boolean {
		if (of === 'week') return weekOffset(now, d) === 0;
		return firstOfMonth(d).getTime() === firstOfMonth(now).getTime();
	}
	let view = $state<View>(page.url.searchParams.get('view') === 'month' ? 'month' : 'week');
	let at = $state(initialAt());
	let direction = $state(0);
	let selected = $state(initialAt() ?? localDay(new Date()));
	let menuOpen = $state(false);
	let planOpen = $state(false);
	let startOpen = $state(false);
	let moveOpen = $state(false);
	let confirmDeleteId = $state<string | null>(null);

	onMount(() => {
		const tick = setInterval(() => (now = new Date()), 60_000);
		return () => clearInterval(tick);
	});

	const shown = $derived(at ? parseDay(at) : now);
	const week = $derived(weekStart(shown));
	const days = $derived(weekView({ schedule: app.schedule, sessions: app.sessions, now, shown }));
	const monthDays = $derived(
		view === 'month'
			? monthView({ schedule: app.schedule, sessions: app.sessions, now, shown })
			: []
	);
	const day = $derived(
		days.find((d) => d.day === selected) ?? days.find((d) => d.today) ?? days[0]
	);
	const routine = $derived(day.routineId ? app.routineMap.get(day.routineId) : undefined);
	const lookup = (id: string) => app.exercise(id);
	const offset = $derived(weekOffset(now, shown));
	const current = $derived(isCurrent(view, shown));
	const title = $derived.by(() => {
		if (view === 'month') return cap(monthName(shown));
		if (offset === 0) return t('home.title');
		if (offset === 1) return t('home.nextWeek');
		if (offset === -1) return t('home.lastWeek');
		return offset > 0
			? t('home.inWeeks', { count: offset })
			: t('home.weeksAgo', { count: -offset });
	});
	const subtitle = $derived(
		view === 'month'
			? String(shown.getFullYear())
			: `${dayMonth(days[0].day)} - ${dayMonth(days[6].day)}`
	);
	const monthDone = $derived(monthDays.filter((d) => d.inMonth && d.finished).length);
	const volume = $derived(day.finished ? tonnesParts(volumeG(day.finished, lookup)) : ['', '']);
	const reminder = $derived(app.exportReminderDue(now));

	function show(nextView: View, nextShown: Date | null) {
		view = nextView;
		at = !nextShown || isCurrent(nextView, nextShown) ? null : localDay(nextShown);
		const query = [nextView === 'month' ? 'view=month' : '', at ? `at=${at}` : '']
			.filter(Boolean)
			.join('&');
		const target = query ? resolve(`/?${query}`) : resolve('/');
		void goto(target, { shallow: true, replace: true, state: page.state });
	}

	function step(by: 1 | -1) {
		direction = by;
		if (view === 'month') {
			show('month', firstOfMonth(shown, by));
			return;
		}
		const next = addDays(parseDay(day.day), 7 * by);
		show('week', next);
		const today = localDay(now);
		selected = weekStart(next) === weekStart(now) ? today : localDay(next);
	}

	function goToday() {
		direction = 0;
		selected = localDay(now);
		show(view, null);
	}

	function switchView(next: View) {
		if (next === view) return;
		direction = 0;
		if (next === 'month') {
			show('month', parseDay(day.day));
			return;
		}
		const firstDay = current ? now : firstOfMonth(shown);
		selected = localDay(firstDay);
		show('week', firstDay);
	}

	function openDay(d: MonthDay) {
		direction = 0;
		selected = d.day;
		show('week', parseDay(d.day));
	}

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

	function deleteFinished(sessionId: string) {
		app.deleteFinishedSession(sessionId);
		confirmDeleteId = null;
	}

	async function start(routineId: string) {
		const session = app.startSession(routineId);
		if (session) await goto(resolve('/workout'));
	}
</script>

<header class="top">
	<div>
		<h1>{title}</h1>
		<div class="range-row">
			<p class="range muted">{subtitle}</p>
			{#if !current}
				<button type="button" class="chip today" onclick={goToday}>{t('home.today')}</button>
			{/if}
		</div>
	</div>
	<button
		type="button"
		class="icon-btn menu"
		aria-label={t('home.menu')}
		onclick={() => (menuOpen = true)}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
	</button>
</header>

<InstallCard />

{#if app.activeSession}
	<a class="resume card" href={resolve('/workout')} style:--accent={app.activeSession.color}>
		<span class="eyebrow">{t('home.inProgress')}</span>
		<strong>{app.activeSession.routineName}</strong>
		<span class="go" aria-hidden="true">{t('home.resume')}</span>
	</a>
{/if}

{#if reminder}
	<button type="button" class="reminder" onclick={() => (menuOpen = true)}>
		{t('home.backupReminder')}
	</button>
{/if}

<div class="views">
	<button
		type="button"
		class="icon-btn step"
		aria-label={t(`home.prev.${view}`)}
		onclick={() => step(-1)}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
	</button>
	<div class="switch" role="group" aria-label={t('home.view')}>
		{#each VIEWS as option (option)}
			<button type="button" aria-pressed={view === option} onclick={() => switchView(option)}>
				{t(`home.view.${option}`)}
			</button>
		{/each}
	</div>
	<button
		type="button"
		class="icon-btn step"
		aria-label={t(`home.next.${view}`)}
		onclick={() => step(1)}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
	</button>
</div>

{#if view === 'month'}
	<MonthGrid
		days={monthDays}
		label={`${title} ${subtitle}`}
		onpick={openDay}
		onswipe={step}
		{direction}
	/>
	<p class="month-done muted">{t('home.monthDone', { count: monthDone })}</p>
{:else}
	<WeekStrip {days} {selected} onselect={pickDay} onmove={move} onswipe={step} {direction} />

	<section class="preview card" style:--accent={day.finished?.color ?? routine?.color ?? '#E6E0D6'}>
		<header class="ph">
			<span class="eyebrow">
				{day.today
					? t('home.dayToday', { day: cap(weekdayName(day.index, 'long')) })
					: cap(weekdayName(day.index, 'long'))}
			</span>
			<h2>
				{#if day.finished}
					{day.finished.routineName}
				{:else if routine}
					{routine.name || t('home.untitled')}
				{:else}
					{t('home.rest')}
				{/if}
			</h2>
			{#if day.missed}<span class="badge">{t('home.missed')}</span>{/if}
			{#if day.finished}<span class="badge done">{t('home.done')}</span>{/if}
		</header>

		{#if day.finished}
			{@const s = day.finished}
			<dl class="stats">
				<div>
					<dt>{t('stat.time')}</dt>
					<dd>{duration(Date.parse(s.finishedAt ?? s.startedAt) - Date.parse(s.startedAt))}</dd>
				</div>
				<div>
					<dt>{t('stat.sets')}</dt>
					<dd>{setsDone(s)}</dd>
				</div>
				<div>
					<dt>{t('stat.volume')}</dt>
					<dd>
						{volume[0]}
						<small>{volume[1]}</small>
					</dd>
				</div>
			</dl>
			<a class="btn" href={resolve(`/summary?id=${s.id}`)}>{t('home.seeSummary')}</a>
			{#if confirmDeleteId === s.id}
				<p>{t('summary.deleteAsk')}</p>
				<div class="row pair">
					<button type="button" class="btn" onclick={() => (confirmDeleteId = null)}>
						{t('summary.keep')}
					</button>
					<button type="button" class="btn danger" onclick={() => deleteFinished(s.id)}>
						{t('summary.delete')}
					</button>
				</div>
			{:else}
				<button type="button" class="btn danger" onclick={() => (confirmDeleteId = s.id)}>
					{t('home.deleteWorkout')}
				</button>
			{/if}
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
										: t('home.pickOne')}
								</span>
							</div>
						{/each}
					</li>
				{:else}
					<li class="muted">{t('home.noCards')}</li>
				{/each}
			</ol>
			<button
				type="button"
				class="btn primary big"
				disabled={!!app.activeSession || routine.blocks.length === 0}
				onclick={() => start(routine.id)}
			>
				{t('home.start')}
			</button>
			<div class="row pair">
				{#if !day.past}
					<button type="button" class="btn" onclick={() => (planOpen = true)}>
						<span aria-hidden="true">⇄</span>
						{t('home.swap')}
					</button>
				{/if}
				{#if days.some((d) => canDrop(day, d))}
					<button type="button" class="btn" onclick={() => (moveOpen = true)}>
						<span aria-hidden="true">→</span>
						{t('home.moveDay')}
					</button>
				{/if}
			</div>
			<button type="button" class="btn danger" onclick={() => plan(null, false)}>
				{t('home.remove')}
			</button>
		{:else}
			<p class="muted">{t('home.nothing')}</p>
			<div class="row">
				{#if !day.past}
					<button type="button" class="btn primary" onclick={() => (planOpen = true)}>
						{t('home.pickRoutine')}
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
			{t('home.startOther')}
		</button>
	{/if}
{/if}

<RoutinePicker
	bind:open={planOpen}
	title={t('home.planTitle', { day: cap(weekdayName(day.index, 'long')) })}
	withScope
	allowRest={!!routine}
	onpick={plan}
/>
<RoutinePicker
	bind:open={startOpen}
	title={t('home.startTitle')}
	onpick={(id: string | null) => id && start(id)}
/>
<HomeMenu bind:open={menuOpen} />

<Sheet bind:open={moveOpen} title={t('home.moveTitle')}>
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
				{target.routineId
					? t('home.swapWith', {
							day: cap(weekdayName(target.index, 'long')),
							name: app.routineMap.get(target.routineId)?.name ?? ''
						})
					: cap(weekdayName(target.index, 'long'))}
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

	.range-row {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 40px;
	}

	.range {
		font-weight: 650;
	}

	.today {
		min-height: 32px;
		padding: 0 12px;
		font-size: 14px;
		font-weight: 800;
		box-shadow: 2px 2px 0 var(--line);
	}

	.views {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 6px;
		margin-bottom: 14px;
	}

	.step svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.switch {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		padding: 3px;
		border: var(--border);
		border-radius: 999px;
		background: var(--paper);
		box-shadow: var(--shadow);
	}

	.switch button {
		min-height: 40px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		font-weight: 800;
		font-size: 15px;
		color: var(--ink-soft);
		transition:
			background-color 160ms var(--ease),
			color 160ms var(--ease);
	}

	.switch button[aria-pressed='true'] {
		background: var(--ink);
		color: var(--bg);
	}

	.month-done {
		margin-top: 12px;
		text-align: center;
		font-weight: 700;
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
