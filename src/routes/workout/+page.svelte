<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { app } from '#lib/state/app.svelte.ts';
	import { exerciseName, t } from '#lib/i18n/index.svelte.ts';
	import type { Exercise, Rating, Side } from '#lib/model/types.ts';
	import {
		completeCard,
		doOtherToo,
		everythingDone,
		isFinishedLog,
		lastDoneRef,
		logStarted,
		moveBlock,
		nextOpenRef,
		nextSet,
		pickForSlot,
		rate,
		reopenCard,
		requiredDone,
		shiftRest,
		skipCard,
		swapAlternative,
		toggleHalf,
		toggleSet,
		type LogRef
	} from '#lib/workout/flow.ts';
	import { Sortable } from '#lib/ui/sortable.svelte.ts';
	import { POW_MS, chime, pow, reducedMotion, vibrate } from '#lib/ui/feedback.ts';
	import { cardTitle } from '#lib/ui/cardText.ts';
	import { clock } from '#lib/ui/format.ts';
	import WorkoutCard from '#lib/ui/WorkoutCard.svelte';
	import RestBar from '#lib/ui/RestBar.svelte';
	import { FloatTimer, canFloat, type FloatView } from '#lib/ui/floatTimer.ts';
	import Sheet from '#lib/ui/Sheet.svelte';
	import HistorySheet from '#lib/ui/HistorySheet.svelte';
	import LibrarySheet from '#lib/ui/LibrarySheet.svelte';

	const session = $derived(app.activeSession);
	const sortable = new Sortable();
	const lookup = (id: string) => app.exercise(id);

	let now = $state(Date.now());
	let list: HTMLOListElement | undefined = $state();
	let dropping = $state(false);
	let menuRef = $state<LogRef | null>(null);
	let menuOpen = $state(false);
	let finishOpen = $state(false);
	let confirmDiscard = $state(false);
	let historyOpen = $state(false);
	let pickRef = $state<LogRef | null>(null);
	let pickOpen = $state(false);
	let floatOk = $state(false);

	const menuLog = $derived(
		session && menuRef ? session.blocks[menuRef.block]?.logs[menuRef.log] : undefined
	);
	const pickLog = $derived(
		session && pickRef ? session.blocks[pickRef.block]?.logs[pickRef.log] : undefined
	);
	const last = $derived(session ? lastDoneRef(session) : null);
	const restEnd = $derived(session?.restEndsAt ? Date.parse(session.restEndsAt) : null);
	const resting = $derived(restEnd !== null && restEnd > now);
	const elapsed = $derived(session ? (now - Date.parse(session.startedAt)) / 1000 : 0);
	const allRequired = $derived(session ? requiredDone(session) : false);

	function save() {
		if (session) app.saveSession(session);
	}

	function iso(): string {
		return new Date().toISOString();
	}

	function floatView(): FloatView | null {
		const s = app.activeSession;
		if (!s) return null;
		const at = Date.now();
		const up = nextSet(s);
		const upLog = up ? s.blocks[up.ref.block].logs[up.ref.log] : undefined;
		const next =
			up && upLog ? t('rest.next', { name: cardTitle(upLog.card, lookup), set: up.set + 1 }) : '';
		const end = s.restEndsAt ? Date.parse(s.restEndsAt) : null;
		if (end === null || end <= at) {
			return { label: t('rest.over'), time: t('rest.go'), ratio: 0, next, go: true };
		}
		const doneAt = lastDoneRef(s)?.at;
		const start = doneAt ? Date.parse(doneAt) : at;
		const left = (end - at) / 1000;
		const total = Math.max(1, (end - start) / 1000);
		return { label: t('rest.label'), time: clock(left), ratio: left / total, next, go: false };
	}

	const floater = new FloatTimer({
		view: floatView,
		onskip: () => {
			const s = app.activeSession;
			if (!s?.restEndsAt) return;
			s.restEndsAt = null;
			app.saveSession(s);
		}
	});

	onMount(() => {
		if (session?.restEndsAt && Date.parse(session.restEndsAt) <= Date.now()) {
			session.restEndsAt = null;
			save();
		}

		let lock: WakeLockSentinel | null = null;
		const wake = async () => {
			try {
				if (document.visibilityState === 'visible' && 'wakeLock' in navigator) {
					lock = await navigator.wakeLock.request('screen');
				}
			} catch {
				lock = null;
			}
		};
		const rewake = () => void wake();
		rewake();
		document.addEventListener('visibilitychange', rewake);

		if (canFloat()) {
			floatOk = true;
			void floater.prepare();
		}

		const timer = setInterval(() => {
			now = Date.now();
			const s = app.activeSession;
			if (s?.restEndsAt && Date.parse(s.restEndsAt) <= now) {
				s.restEndsAt = null;
				app.saveSession(s);
				if (document.visibilityState === 'visible') {
					vibrate([180, 90, 180]);
					if (app.settings.soundOn) chime();
				}
			}
			floater.draw();
		}, 250);

		return () => {
			clearInterval(timer);
			void floater.close();
			document.removeEventListener('visibilitychange', rewake);
			void lock?.release().catch(() => undefined);
		};
	});

	function logAt(ref: LogRef) {
		const log = session?.blocks[ref.block].logs[ref.log];
		if (!log) throw new Error('No active session');
		return log;
	}

	function onToggle(ref: LogRef, set: number) {
		if (!session) return;
		toggleSet(session, ref, set, iso());
		save();
	}

	function onHalf(ref: LogRef, set: number, side: Side) {
		if (!session) return;
		toggleHalf(session, ref, set, side, iso());
		save();
	}

	async function onDone(ref: LogRef, rating: Rating | null, el: HTMLElement) {
		if (!session) return;
		const log = logAt(ref);
		if (rating) rate(log, rating);
		vibrate([30, 60, 30]);
		const rect = el.getBoundingClientRect();
		pow(session.color, rect.left + rect.width / 2, rect.top + Math.min(rect.height / 2, 220));
		completeCard(log, iso());
		save();
		await tick();
		if (everythingDone(session)) {
			setTimeout(() => void finish(), reducedMotion() ? 150 : POW_MS);
			return;
		}
		const next = nextOpenRef(session);
		if (!next) return;
		const id = logAt(next).card.id;
		setTimeout(
			() => {
				document
					.querySelector(`[data-log="${CSS.escape(id)}"]`)
					?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
			},
			reducedMotion() ? 0 : POW_MS - 300
		);
	}

	async function finish() {
		const s = app.activeSession;
		if (!s) return;
		app.finishSession(s);
		finishOpen = false;
		await app.flush();
		await goto(resolve(`/summary?id=${s.id}`));
	}

	async function discard() {
		const s = app.activeSession;
		if (!s) return;
		app.discardSession(s);
		finishOpen = false;
		await app.flush();
		await goto(resolve('/'));
	}

	function openMenu(ref: LogRef) {
		menuRef = ref;
		menuOpen = true;
	}

	function menuAction(action: (ref: LogRef) => void) {
		const ref = menuRef;
		menuOpen = false;
		if (!ref || !session) return;
		action(ref);
		save();
	}

	function pressBlock(event: PointerEvent, blockId: string, index: number) {
		const el = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-unit="block"]');
		if (!el || !list) return;
		const units = [...list.querySelectorAll<HTMLElement>('[data-unit="block"]')];
		sortable.press(event, {
			id: blockId,
			el,
			units,
			rows: units,
			snap: false,
			ondrop: ({ to }) => {
				if (!session) return;
				dropping = true;
				moveBlock(session, index, to);
				save();
				requestAnimationFrame(() => (dropping = false));
			}
		});
	}

	function pickSlot(exercises: Exercise[]) {
		const ref = pickRef;
		pickOpen = false;
		if (!ref || !session || !exercises[0]) return;
		pickForSlot(logAt(ref), exercises[0], app.progress);
		save();
	}
</script>

{#if !session}
	<div class="empty">
		<h1>{t('workout.none')}</h1>
		<p class="muted">{t('workout.noneHint')}</p>
		<a class="btn primary" href={resolve('/')}>{t('workout.home')}</a>
	</div>
{:else}
	<div class="workout" style:--accent={session.color}>
		<header class="top">
			<a class="icon-btn back" href={resolve('/')} aria-label={t('workout.back')}>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
			</a>
			<div class="titles">
				<h1>{session.routineName || t('summary.workout')}</h1>
				<span class="elapsed" aria-label={t('workout.elapsed')}>{clock(elapsed)}</span>
			</div>
			<button
				type="button"
				class="btn finish"
				class:primary={allRequired}
				onclick={() => {
					confirmDiscard = false;
					finishOpen = true;
				}}
			>
				{t('workout.finish')}
			</button>
		</header>

		<ol class="blocks" bind:this={list} aria-label={t('workout.cards')}>
			{#each session.blocks as block, bi (block.id)}
				{@const superset = block.logs.length > 1}
				<li
					class="block"
					class:superset
					class:lifted={sortable.dragId === block.id}
					data-unit="block"
					data-id={block.id}
					animate:flip={{ duration: dropping || reducedMotion() ? 0 : 240 }}
					onpointerdown={(e) => {
						const t = e.target as HTMLElement;
						if (t.closest('[data-grab]')) pressBlock(e, block.id, bi);
					}}
				>
					{#if superset}
						<div class="ss-label" data-grab>{t('workout.superset')}</div>
					{/if}
					<div class="cards">
						{#each block.logs as log, li (log.card.id)}
							<WorkoutCard
								{log}
								letter={superset ? String.fromCharCode(65 + li) : null}
								{now}
								lifted={sortable.dragId === block.id}
								ontoggle={(i: number) => onToggle({ block: bi, log: li }, i)}
								onhalf={(i: number, side: Side) => onHalf({ block: bi, log: li }, i, side)}
								onchange={save}
								ondone={(r: Rating | null, el: HTMLElement) =>
									void onDone({ block: bi, log: li }, r, el)}
								onreopen={() => {
									reopenCard(log);
									save();
								}}
								onmenu={() => openMenu({ block: bi, log: li })}
								onpick={() => {
									pickRef = { block: bi, log: li };
									pickOpen = true;
								}}
								onstepdown={(weights: (number | null)[]) => {
									log.sets.forEach((s, i) => (s.weightG = weights[i] ?? s.weightG));
									save();
								}}
							/>
						{/each}
					</div>
					{#if resting && restEnd && last && last.ref.block === bi}
						<RestBar
							endsAt={restEnd}
							startedAt={Date.parse(last.at)}
							{now}
							onshift={(sec: number) => {
								shiftRest(session, sec, iso());
								save();
							}}
							onskip={() => {
								session.restEndsAt = null;
								save();
							}}
							onfloat={floatOk ? () => void floater.show() : undefined}
						/>
					{/if}
				</li>
			{/each}
		</ol>

		<button
			type="button"
			class="btn big finish-bottom"
			class:primary={allRequired}
			onclick={() => {
				confirmDiscard = false;
				finishOpen = true;
			}}
		>
			{t('workout.finishBottom')}
		</button>
	</div>

	<Sheet bind:open={menuOpen} title={menuLog ? cardTitle(menuLog.card, lookup) : t('workout.card')}>
		{#if menuLog && menuRef}
			{@const started = logStarted(menuLog)}
			{@const alt = menuLog.card.alternative}
			<div class="menu">
				{#if alt && !started && !isFinishedLog(menuLog)}
					<button
						type="button"
						class="btn"
						onclick={() => menuAction((ref) => swapAlternative(logAt(ref), app.progress))}
					>
						{t('workout.swapFor', {
							name: exerciseName(app.exercise(alt.exerciseId)) ?? t('workout.theOther')
						})}
					</button>
				{/if}
				{#if alt && isFinishedLog(menuLog) && started}
					<button
						type="button"
						class="btn"
						onclick={() => menuAction((ref) => doOtherToo(session, ref, app.progress))}
					>
						{t('workout.doOtherToo')}
					</button>
				{/if}
				{#if menuLog.card.openSlot && !started && !isFinishedLog(menuLog)}
					<button
						type="button"
						class="btn"
						onclick={() => {
							pickRef = menuRef;
							menuOpen = false;
							pickOpen = true;
						}}
					>
						{menuLog.card.target ? t('workout.pickAnother') : t('workout.pickOne')}
					</button>
				{/if}
				{#if (menuLog.card.optional || menuLog.card.openSlot) && !isFinishedLog(menuLog)}
					<button
						type="button"
						class="btn"
						onclick={() => menuAction((ref) => skipCard(logAt(ref), iso()))}
					>
						{t('workout.skip')}
					</button>
				{/if}
				{#if isFinishedLog(menuLog)}
					<button
						type="button"
						class="btn"
						onclick={() => menuAction((ref) => reopenCard(logAt(ref)))}
					>
						{t('workout.openAgain')}
					</button>
				{/if}
				{#if menuRef.block > 0}
					<button
						type="button"
						class="btn"
						onclick={() => menuAction((ref) => moveBlock(session, ref.block, ref.block - 1))}
					>
						{t('workout.up')}
					</button>
				{/if}
				{#if menuRef.block < session.blocks.length - 1}
					<button
						type="button"
						class="btn"
						onclick={() => menuAction((ref) => moveBlock(session, ref.block, ref.block + 1))}
					>
						{t('workout.down')}
					</button>
				{/if}
				{#if menuLog.card.target}
					<button
						type="button"
						class="btn"
						onclick={() => {
							menuOpen = false;
							historyOpen = true;
						}}
					>
						{t('workout.history')}
					</button>
				{/if}
			</div>
		{/if}
	</Sheet>

	<HistorySheet
		bind:open={historyOpen}
		card={menuLog?.card ?? null}
		target={menuLog?.card.target ?? null}
	/>

	<LibrarySheet
		bind:open={pickOpen}
		title={pickLog?.card.openSlot?.label || t('workout.pickOne')}
		multi={false}
		muscle={pickLog?.card.openSlot?.muscle ?? null}
		onpick={pickSlot}
	/>

	<Sheet bind:open={finishOpen} title={t('workout.finishTitle')}>
		<div class="menu">
			{#if !allRequired}
				<p class="muted">{t('workout.notDone')}</p>
			{/if}
			<button type="button" class="btn primary big" onclick={() => void finish()}>
				{t('workout.finishGo')}
			</button>
			{#if confirmDiscard}
				<button type="button" class="btn danger" onclick={() => void discard()}>
					{t('workout.confirmDiscard')}
				</button>
			{:else}
				<button type="button" class="btn ghost" onclick={() => (confirmDiscard = true)}>
					{t('workout.discard')}
				</button>
			{/if}
		</div>
	</Sheet>
{/if}

<style>
	.empty {
		display: grid;
		gap: 12px;
		justify-items: start;
		padding-top: 40px;
	}

	.workout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
		padding-bottom: 24px;
	}

	.top {
		position: sticky;
		top: 0;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 10px;
		margin: 0 -16px;
		padding: calc(8px + var(--safe-top)) 16px 10px;
		background: var(--bg);
		border-bottom: 2px solid var(--line-soft);
	}

	.back svg {
		width: 24px;
		height: 24px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.titles {
		flex: 1;
		min-width: 0;
		display: grid;
	}

	h1 {
		font-size: 22px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.elapsed {
		font-size: 14px;
		font-weight: 750;
		color: var(--ink-soft);
		font-variant-numeric: tabular-nums;
	}

	.finish {
		flex: none;
	}

	.blocks {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 14px;
	}

	.block {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
		scroll-margin-top: calc(84px + var(--safe-top));
	}

	.block :global([data-log]) {
		scroll-margin-top: calc(84px + var(--safe-top));
	}

	.block.superset {
		padding: 10px 8px;
		border: var(--border);
		border-radius: calc(var(--radius) + 4px);
		background: color-mix(in srgb, var(--accent) 28%, var(--bg));
	}

	.ss-label {
		font-size: 12px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ink-soft);
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
	}

	.cards {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 10px;
	}

	.finish-bottom {
		margin-top: 8px;
	}

	.menu {
		display: grid;
		gap: 10px;
	}
</style>
