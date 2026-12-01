<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { app } from '../state/app.svelte.ts';
	import { defaultsForEquipment, newCustomExercise } from '../model/factory.ts';
	import {
		EQUIPMENT_GROUPS,
		EQUIPMENT_LABELS,
		MUSCLES,
		STEPS_G,
		type Equipment,
		type EquipmentGroup,
		type Exercise,
		type Mode,
		type Muscle,
		type SideMode
	} from '../model/types.ts';
	import { formatKg } from './format.ts';
	import { edgeFade } from './edgeFade.ts';

	interface Props {
		open: boolean;
		title?: string;
		multi?: boolean;
		muscle?: Muscle | null;
		onpick?: (exercises: Exercise[]) => void;
		browse?: boolean;
	}

	let {
		open = $bindable(),
		title = 'Add exercises',
		multi = true,
		muscle = null,
		onpick,
		browse = false
	}: Props = $props();

	let query = $state('');
	let muscleFilter = $state<Muscle | null>(null);
	let groupFilter = $state<EquipmentGroup | null>(null);
	let picked = $state<string[]>([]);
	let creating = $state(false);
	let editing = $state<Exercise | null>(null);

	let draftName = $state('');
	let draftMuscle = $state<Muscle>('back');
	let draftEquipment = $state<Equipment>('dumbbell');
	let draftMode = $state<Mode>('weight_reps');
	let draftSide = $state<SideMode>('both');
	let draftStep = $state(1000);

	$effect(() => {
		if (open) {
			picked = [];
			query = '';
			creating = false;
			editing = null;
			muscleFilter = muscle;
			groupFilter = null;
		}
	});

	const MODE_LABELS: Record<Mode, string> = {
		weight_reps: 'Weight and reps',
		bodyweight_max: 'Reps to failure',
		timed_hold: 'Timed hold',
		duration: 'Minutes'
	};
	const SIDE_LABELS: Record<SideMode, string> = {
		both: 'Both',
		each_leg: 'Each leg',
		each_arm: 'Each arm'
	};

	const results = $derived.by(() => {
		const q = query.trim().toLocaleLowerCase();
		const members = groupFilter
			? (EQUIPMENT_GROUPS.find((g) => g.id === groupFilter)?.members as readonly Equipment[])
			: null;
		return app.exercises
			.filter((e) => !muscleFilter || e.muscle === muscleFilter)
			.filter((e) => !members || members.includes(e.equipment))
			.filter((e) => !q || e.name.toLocaleLowerCase().includes(q))
			.sort((a, b) => Number(b.custom) - Number(a.custom) || a.name.localeCompare(b.name));
	});

	function toggle(e: Exercise) {
		if (browse) {
			editing = { ...e };
			return;
		}
		if (!multi) {
			onpick?.([e]);
			open = false;
			return;
		}
		picked = picked.includes(e.id) ? picked.filter((id) => id !== e.id) : [...picked, e.id];
	}

	function startCustom() {
		creating = true;
		draftName = query.trim();
		draftMuscle = muscleFilter ?? muscle ?? 'back';
		setEquipment(draftEquipment);
	}

	function setEquipment(eq: Equipment) {
		draftEquipment = eq;
		const d = defaultsForEquipment(eq);
		draftMode = draftMuscle === 'cardio' ? 'duration' : d.mode;
		draftSide = d.sideMode;
		draftStep = d.stepG;
	}

	function saveCustom() {
		const name = draftName.trim();
		if (!name) return;
		const exercise: Exercise = {
			...newCustomExercise(name, draftMuscle, draftEquipment),
			mode: draftMode,
			sideMode: draftSide,
			stepG: draftStep
		};
		app.saveExercise(exercise);
		creating = false;
		query = '';
		if (browse) return;
		if (multi) picked = [...picked, exercise.id];
		else {
			onpick?.([exercise]);
			open = false;
		}
	}

	function saveEdit() {
		if (!editing) return;
		app.saveExercise(editing);
		editing = null;
	}

	function confirm() {
		const chosen = picked.map((id) => app.exercise(id)).filter((e): e is Exercise => !!e);
		onpick?.(chosen);
		open = false;
	}
</script>

<Sheet bind:open {title} tall>
	{#if creating}
		<form
			class="custom"
			onsubmit={(e) => {
				e.preventDefault();
				saveCustom();
			}}
		>
			<label class="field">
				<span>Name</span>
				<!-- svelte-ignore a11y_autofocus -->
				<input class="input" bind:value={draftName} maxlength="60" autofocus required />
			</label>
			<fieldset>
				<legend class="eyebrow">Muscle group</legend>
				<div class="wrap">
					{#each MUSCLES as m (m.id)}
						<button
							type="button"
							class="chip"
							aria-pressed={draftMuscle === m.id}
							onclick={() => {
								draftMuscle = m.id;
								setEquipment(draftEquipment);
							}}
						>
							{m.label}
						</button>
					{/each}
				</div>
			</fieldset>
			<fieldset>
				<legend class="eyebrow">Equipment</legend>
				<div class="wrap">
					{#each Object.entries(EQUIPMENT_LABELS) as [id, label] (id)}
						<button
							type="button"
							class="chip"
							aria-pressed={draftEquipment === id}
							onclick={() => setEquipment(id as Equipment)}
						>
							{label}
						</button>
					{/each}
				</div>
			</fieldset>
			<div class="grid2">
				<label class="field">
					<span>Mode</span>
					<select class="input" bind:value={draftMode}>
						{#each Object.entries(MODE_LABELS) as [id, label] (id)}
							<option value={id}>{label}</option>
						{/each}
					</select>
				</label>
				<label class="field">
					<span>Sides</span>
					<select class="input" bind:value={draftSide}>
						{#each Object.entries(SIDE_LABELS) as [id, label] (id)}
							<option value={id}>{label}</option>
						{/each}
					</select>
				</label>
			</div>
			<label class="field">
				<span>Weight step</span>
				<select class="input" bind:value={draftStep}>
					{#each STEPS_G as step (step)}
						<option value={step}>{formatKg(step)} kg</option>
					{/each}
				</select>
			</label>
			<div class="row-actions">
				<button type="button" class="btn ghost" onclick={() => (creating = false)}>Back</button>
				<button type="submit" class="btn primary" disabled={!draftName.trim()}>
					Save exercise
				</button>
			</div>
		</form>
	{:else if editing}
		<div class="custom">
			<h3>{editing.name}</h3>
			<p class="muted">
				{MUSCLES.find((m) => m.id === editing!.muscle)?.label} · {EQUIPMENT_LABELS[
					editing.equipment
				]}
				· {MODE_LABELS[editing.mode]}
			</p>
			<label class="field">
				<span>Weight step</span>
				<select class="input" bind:value={editing.stepG}>
					{#each STEPS_G as step (step)}
						<option value={step}>{formatKg(step)} kg</option>
					{/each}
				</select>
			</label>
			<div class="row-actions">
				<button type="button" class="btn ghost" onclick={() => (editing = null)}>Back</button>
				<button type="button" class="btn primary" onclick={saveEdit}>Save</button>
			</div>
		</div>
	{:else}
		<div class="filters">
			<input
				class="input search"
				type="search"
				placeholder="Search exercises"
				aria-label="Search exercises"
				bind:value={query}
			/>
			<div class="scroller" role="group" aria-label="Muscle group" {@attach edgeFade}>
				{#each MUSCLES as m (m.id)}
					<button
						type="button"
						class="chip"
						aria-pressed={muscleFilter === m.id}
						onclick={() => (muscleFilter = muscleFilter === m.id ? null : m.id)}
					>
						{m.label}
					</button>
				{/each}
			</div>
			<div class="scroller" role="group" aria-label="Equipment" {@attach edgeFade}>
				{#each EQUIPMENT_GROUPS as g (g.id)}
					<button
						type="button"
						class="chip"
						aria-pressed={groupFilter === g.id}
						onclick={() => (groupFilter = groupFilter === g.id ? null : g.id)}
					>
						{g.label}
					</button>
				{/each}
			</div>
		</div>
		<ul class="list">
			<li>
				<button type="button" class="item custom-row" onclick={startCustom}>
					<span class="plus" aria-hidden="true">
						<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
					</span>
					<span class="name">Custom exercise</span>
				</button>
			</li>
			{#each results as e (e.id)}
				{@const n = picked.indexOf(e.id)}
				<li>
					<button
						type="button"
						class="item"
						aria-pressed={browse ? undefined : n !== -1}
						onclick={() => toggle(e)}
					>
						<span class="check" class:on={n !== -1} aria-hidden="true">
							{n !== -1 ? n + 1 : ''}
						</span>
						<span class="name">{e.name}</span>
						<span class="meta">
							{EQUIPMENT_LABELS[e.equipment]}{e.custom ? ' · custom' : ''}{browse
								? ` · ${formatKg(e.stepG)} kg step`
								: ''}
						</span>
					</button>
				</li>
			{:else}
				<li class="empty muted">No exercises match. Try another filter or add a custom one.</li>
			{/each}
		</ul>
	{/if}
	{#snippet footer()}
		{#if multi && !browse && !creating}
			<button
				type="button"
				class="btn primary big"
				disabled={picked.length === 0}
				onclick={confirm}
			>
				{picked.length === 0
					? 'Pick exercises'
					: `Add ${picked.length} exercise${picked.length === 1 ? '' : 's'}`}
			</button>
		{/if}
	{/snippet}
</Sheet>

<style>
	.filters {
		display: grid;
		gap: 10px;
		position: sticky;
		top: -6px;
		z-index: 1;
		background: var(--bg);
		padding: 6px 0 10px;
	}

	.scroller {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		margin: 0 -20px;
		padding: 2px 20px;
		scrollbar-width: none;
		--fade-l: 0px;
		--fade-r: 0px;
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 var(--fade-l),
			#000 calc(100% - var(--fade-r)),
			transparent
		);
	}

	.scroller:global(.more-left) {
		--fade-l: 44px;
	}

	.scroller:global(.more-right) {
		--fade-r: 56px;
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.item {
		display: grid;
		grid-template-columns: 32px 1fr;
		grid-template-areas: 'check name' 'check meta';
		align-items: center;
		column-gap: 12px;
		width: 100%;
		min-height: 60px;
		padding: 8px 14px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
		text-align: left;
	}

	.item[aria-pressed='true'] {
		background: color-mix(in srgb, var(--accent) 22%, var(--paper));
	}

	.custom-row {
		grid-template-areas: 'check name';
		border-style: dashed;
	}

	.check,
	.plus {
		grid-area: check;
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: var(--border);
		border-radius: 10px;
		font-weight: 800;
		font-size: 15px;
		transition:
			background-color 140ms var(--ease),
			transform 200ms var(--spring);
	}

	.check.on {
		background: var(--ink);
		color: var(--bg);
		transform: scale(1.08);
	}

	.plus {
		border-style: dashed;
	}

	.plus svg {
		width: 18px;
		height: 18px;
		fill: none;
		stroke: currentColor;
		stroke-width: 3;
		stroke-linecap: round;
	}

	.name {
		grid-area: name;
		font-weight: 700;
	}

	.meta {
		grid-area: meta;
		font-size: 13px;
		color: var(--ink-soft);
	}

	.empty {
		padding: 24px 4px;
		text-align: center;
	}

	.custom {
		display: grid;
		gap: 16px;
	}

	fieldset {
		border: 0;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.wrap {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.grid2 {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
	}

	.row-actions {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
</style>
