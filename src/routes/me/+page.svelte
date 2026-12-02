<script lang="ts">
	import { onMount } from 'svelte';
	import {
		KCAL_BOUNDS,
		MEASUREMENTS,
		emptyDay,
		lastMeasuredDate,
		latestValue,
		phaseColor,
		phaseOn,
		phaseRows,
		rowsBeforePhases,
		sortedPhases,
		phaseLength,
		type MeasurementKey
	} from '#lib/body/phases.ts';
	import { app } from '#lib/state/app.svelte.ts';
	import { addDays, localDay, parseDay } from '#lib/state/dates.ts';
	import { shortDate } from '#lib/i18n/dates.ts';
	import { formatNumber, t } from '#lib/i18n/index.svelte.ts';
	import type { BodyDay } from '#lib/model/types.ts';
	import { cmNumber, dateText, kgNumber, lengthText, phaseName } from '#lib/ui/bodyText.ts';
	import PhaseCard from '#lib/ui/PhaseCard.svelte';
	import PhaseDetail from '#lib/ui/PhaseDetail.svelte';
	import PhasePill from '#lib/ui/PhasePill.svelte';
	import PhaseSheet from '#lib/ui/PhaseSheet.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Stepper from '#lib/ui/Stepper.svelte';

	const DEFAULT_WEIGHT_G = 60_000;
	const DEFAULT_KCAL = 2000;
	const SEED_MM: Record<MeasurementKey, number> = {
		waistMm: 700,
		hipsMm: 950,
		chestMm: 900,
		thighMm: 550,
		armMm: 300
	};
	const FAR_FUTURE = '9999-12-31';

	let now = $state(new Date());
	let viewDate = $state(localDay(new Date()));
	let phaseOpen = $state(false);
	let measureOpen = $state(false);
	let detailOpen = $state(false);
	let detailKey = $state<string | null>(null);
	let flash = $state(false);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;

	onMount(() => {
		const tick = setInterval(() => (now = new Date()), 60_000);
		return () => {
			clearInterval(tick);
			clearTimeout(flashTimer);
		};
	});

	const today = $derived(localDay(now));
	const isToday = $derived(viewDate >= today);
	const current = $derived(app.currentPhase);
	const currentTarget = $derived(current ? app.phaseTargets[current.kind] : null);
	const row = $derived(app.bodyMap.get(viewDate));

	const weightG = $derived(
		row?.weightG ??
			latestValue(app.bodyLog, 'weightG', viewDate) ??
			latestValue(app.bodyLog, 'weightG', FAR_FUTURE) ??
			DEFAULT_WEIGHT_G
	);
	const kcalValue = $derived.by(() => {
		if (row?.kcal != null) return row.kcal;
		const phase = phaseOn(app.phases, viewDate) ?? current;
		return (
			(phase ? app.phaseTargets[phase.kind] : null) ??
			latestValue(app.bodyLog, 'kcal', viewDate) ??
			DEFAULT_KCAL
		);
	});

	const lastMeasured = $derived(lastMeasuredDate(app.bodyLog));
	const phaseCards = $derived(
		sortedPhases(app.phases).map((phase) => ({
			key: phase.id,
			phase,
			rows: phaseRows(app.bodyLog, phase)
		}))
	);
	const beforeRows = $derived(rowsBeforePhases(app.bodyLog, app.phases));
	const detail = $derived(
		detailKey === 'before'
			? { phase: null, rows: beforeRows }
			: (phaseCards.find((c) => c.key === detailKey) ?? null)
	);
	const empty = $derived(app.bodyLog.length === 0 && app.phases.length === 0);

	function shiftDay(delta: number) {
		const next = localDay(addDays(parseDay(viewDate), delta));
		viewDate = next > today ? today : next;
		flash = false;
	}

	function save(patch: Partial<Omit<BodyDay, 'date'>>) {
		app.saveBody(viewDate, patch);
		clearTimeout(flashTimer);
		void app.flush().then(() => {
			flash = true;
			flashTimer = setTimeout(() => (flash = false), 1600);
		});
	}

	function measureValue(key: MeasurementKey): number {
		return (
			row?.[key] ??
			latestValue(app.bodyLog, key, viewDate) ??
			latestValue(app.bodyLog, key, FAR_FUTURE) ??
			SEED_MM[key]
		);
	}

	function openDetail(key: string) {
		detailKey = key;
		detailOpen = true;
	}

	const dayTitle = $derived(isToday ? t('me.today') : shortDate(viewDate));
</script>

<header class="top">
	<h1>{t('me.title')}</h1>
</header>

<section
	class="phase card"
	style:--accent={current ? phaseColor(current.kind) : 'var(--line-soft)'}
>
	<span class="eyebrow">{t('me.phase')}</span>
	{#if current}
		<div class="pill-row">
			<PhasePill kind={current.kind} big />
		</div>
		<p class="since muted">
			{t('me.since', {
				date: dateText(current.startDate, today),
				length: lengthText(phaseLength(current, today))
			})}
		</p>
		<div class="target">
			<span class="target-label">
				<span class="eyebrow">{t('me.target')}</span>
				<span class="muted">{t('me.targetUnit')}</span>
			</span>
			<Stepper
				value={currentTarget}
				step={KCAL_BOUNDS.step}
				min={KCAL_BOUNDS.min}
				max={KCAL_BOUNDS.max}
				emptyBelowMin
				label={t('me.targetFor', { name: phaseName(current.kind) })}
				format={(v: number | null) => (v === null ? '-' : formatNumber(v))}
				onchange={(v: number | null) => app.setPhaseTarget(current.kind, v)}
			/>
		</div>
		<button type="button" class="btn" onclick={() => (phaseOpen = true)}>{t('me.change')}</button>
	{:else}
		<p class="big">{t('me.phaseNone')}</p>
		<p class="muted">{t('me.phaseNoneBody')}</p>
		<button type="button" class="btn ink" onclick={() => (phaseOpen = true)}>
			{t('me.pick')}
		</button>
	{/if}
</section>

<section class="today card" aria-label={t('me.today')}>
	<header class="day-bar">
		<button
			type="button"
			class="icon-btn"
			aria-label={t('me.prevDay')}
			onclick={() => shiftDay(-1)}
		>
			←
		</button>
		<div class="day-title">
			<h2>{dayTitle}</h2>
			<p class="saved-slot" aria-live="polite">
				{#if flash}<span class="saved">✓ {t('me.saved')}</span>{/if}
			</p>
		</div>
		<button
			type="button"
			class="icon-btn"
			aria-label={t('me.nextDay')}
			disabled={isToday}
			onclick={() => shiftDay(1)}
		>
			→
		</button>
	</header>

	<div class="entries">
		<div class="entry" class:pending={row?.weightG == null}>
			<span class="entry-head">
				<span class="eyebrow">{t('me.weight')}</span>
				<span class="unit muted">{t('unit.kg')}</span>
			</span>
			<Stepper
				value={weightG / 1000}
				step={0.1}
				min={20}
				max={400}
				emptyBelowMin
				label={t('me.weight')}
				format={(v: number | null) => (v === null ? '-' : kgNumber(v * 1000))}
				onchange={(v: number | null) => save({ weightG: v === null ? null : Math.round(v * 1000) })}
			/>
		</div>
		<div class="entry" class:pending={row?.kcal == null}>
			<span class="entry-head">
				<span class="eyebrow">{t('me.calories')}</span>
				<span class="unit muted">{t('unit.kcal')}</span>
			</span>
			<Stepper
				value={kcalValue}
				step={KCAL_BOUNDS.step}
				min={0}
				max={10000}
				emptyBelowMin
				label={t('me.calories')}
				format={(v: number | null) => (v === null ? '-' : formatNumber(v))}
				onchange={(v: number | null) => save({ kcal: v })}
			/>
		</div>
	</div>

	<div class="measure">
		{#if measureOpen}
			<div class="measure-head">
				<h3>{t('me.measure.title')}</h3>
				<button type="button" class="link" onclick={() => (measureOpen = false)}>
					{t('me.measure.hide')}
				</button>
			</div>
			<ul class="fields">
				{#each MEASUREMENTS as m (m.id)}
					<li class="field-row" class:pending={(row ?? emptyDay(viewDate))[m.key] === null}>
						<span class="field-name">{t(`measure.${m.id}`)}</span>
						<Stepper
							value={measureValue(m.key) / 10}
							step={0.5}
							min={10}
							max={250}
							emptyBelowMin
							label={`${t(`measure.${m.id}`)}, ${t('unit.cm')}`}
							format={(v: number | null) => (v === null ? '-' : cmNumber(v * 10))}
							onchange={(v: number | null) =>
								save({ [m.key]: v === null ? null : Math.round(v * 10) })}
						/>
					</li>
				{/each}
			</ul>
		{:else}
			<button type="button" class="btn add" onclick={() => (measureOpen = true)}>
				{t('me.measure.add')}
			</button>
			<p class="muted last">
				{lastMeasured
					? t('me.measure.last', { date: dateText(lastMeasured, today) })
					: t('me.measure.never')}
			</p>
		{/if}
	</div>
</section>

<section class="timeline" aria-label={t('me.timeline')}>
	<h2>{t('me.timeline')}</h2>
	{#each phaseCards as card (card.key)}
		<PhaseCard
			phase={card.phase}
			rows={card.rows}
			target={app.phaseTargets[card.phase.kind]}
			{today}
			onopen={() => openDetail(card.key)}
		/>
	{/each}
	{#if beforeRows.length}
		<PhaseCard
			phase={null}
			rows={beforeRows}
			target={null}
			{today}
			onopen={() => openDetail('before')}
		/>
	{/if}
	{#if empty}
		<div class="empty card">
			<p class="big">{t('me.emptyTitle')}</p>
			<p class="muted">{t('me.emptyBody')}</p>
		</div>
	{/if}
</section>

<PhaseSheet bind:open={phaseOpen} />

<Sheet
	bind:open={detailOpen}
	tall
	title={detail?.phase ? phaseName(detail.phase.kind) : t('me.before')}
>
	{#if detail}
		<PhaseDetail
			rows={detail.rows}
			color={detail.phase ? phaseColor(detail.phase.kind) : 'var(--line-soft)'}
		/>
	{/if}
</Sheet>

<style>
	.top {
		display: flex;
		align-items: center;
		min-height: 56px;
		margin-bottom: 12px;
	}

	.phase {
		display: grid;
		gap: 12px;
		padding: 16px 18px 18px;
		margin-bottom: 16px;
		background: color-mix(in srgb, var(--accent) 24%, var(--paper));
	}

	.pill-row {
		display: flex;
	}

	.since {
		font-weight: 650;
	}

	.target {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}

	.target :global(.stepper) {
		flex: none;
	}

	.target-label {
		display: grid;
		gap: 2px;
	}

	.big {
		font-weight: 750;
		font-size: 20px;
	}

	.today {
		display: grid;
		gap: 12px;
		padding: 8px 18px 18px;
		margin-bottom: 24px;
	}

	.day-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		margin: 0 -10px;
	}

	.day-title {
		min-width: 0;
		text-align: center;
	}

	.day-title h2 {
		overflow-wrap: anywhere;
	}

	.icon-btn:disabled {
		opacity: 0.3;
	}

	.entries {
		display: grid;
		gap: 12px;
	}

	.entry {
		display: grid;
		gap: 6px;
		padding: 12px;
		border-radius: var(--radius-sm);
		background: var(--wash);
	}

	.entry-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 8px;
	}

	.entry :global(.stepper) {
		width: 100%;
		background: var(--paper);
	}

	.entry :global(output) {
		font-size: 24px;
		font-weight: 800;
	}

	.pending :global(output) {
		color: var(--ink-faint);
	}

	.unit {
		font-weight: 700;
	}

	.saved-slot {
		min-height: 18px;
		font-size: 13px;
		font-weight: 800;
		color: var(--ink-soft);
	}

	.saved {
		display: inline-block;
		animation: pop 200ms var(--ease);
	}

	@keyframes pop {
		from {
			opacity: 0;
			transform: translateY(3px);
		}
	}

	.measure {
		display: grid;
		gap: 8px;
	}

	.measure-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.link {
		min-height: var(--tap);
		padding: 0 4px;
		border: 0;
		background: none;
		font-weight: 800;
		font-size: 15px;
		color: var(--ink-soft);
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-thickness: 2px;
	}

	.add {
		width: 100%;
	}

	.last {
		text-align: center;
		font-size: 14px;
	}

	.fields {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.field-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.field-row :global(.stepper) {
		flex: none;
	}

	.field-name {
		min-width: 0;
		font-weight: 700;
		overflow-wrap: anywhere;
	}

	.timeline {
		display: grid;
		gap: 12px;
	}

	.empty {
		padding: 24px 18px;
		display: grid;
		gap: 6px;
		background: var(--wash);
		box-shadow: none;
		border-style: dashed;
	}
</style>
