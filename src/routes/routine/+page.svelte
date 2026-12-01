<script lang="ts">
	import { flip } from 'svelte/animate';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { app } from '#lib/state/app.svelte.ts';
	import { ACCENTS } from '#lib/model/colors.ts';
	import { newCard, MAX_REST_SEC, MIN_REST_SEC, REST_STEP_SEC } from '#lib/model/factory.ts';
	import { MUSCLES, type Card, type Exercise, type Muscle } from '#lib/model/types.ts';
	import {
		addCards,
		linkWithNext,
		locate,
		moveBlock,
		moveCard,
		moveCardBy,
		removeCard,
		unlinkAll,
		unlinkCard
	} from '#lib/state/routineOps.ts';
	import { Sortable } from '#lib/ui/sortable.svelte.ts';
	import BuilderCard from '#lib/ui/BuilderCard.svelte';
	import RestPill from '#lib/ui/RestPill.svelte';
	import Sheet from '#lib/ui/Sheet.svelte';
	import Stepper from '#lib/ui/Stepper.svelte';
	import LibrarySheet from '#lib/ui/LibrarySheet.svelte';
	import CardEditor from '#lib/ui/CardEditor.svelte';
	import HistorySheet from '#lib/ui/HistorySheet.svelte';
	import { cardTitle } from '#lib/ui/cardText.ts';
	import { clock } from '#lib/ui/format.ts';

	const routine = $derived(app.routineMap.get(page.url.searchParams.get('id') ?? ''));
	const sortable = new Sortable();
	let list: HTMLOListElement | undefined = $state();
	let dropping = $state(false);

	let pickerOpen = $state(false);
	let slotOpen = $state(false);
	let editorOpen = $state(false);
	let menuOpen = $state(false);
	let blockMenuOpen = $state(false);
	let restOpen = $state(false);
	let historyOpen = $state(false);
	let routineMenuOpen = $state(false);
	let colorOpen = $state(false);
	const accentName = $derived(ACCENTS.find((a) => a.hex === routine?.color)?.name ?? 'Custom');
	let confirmDelete = $state(false);

	let activeCardId = $state<string | null>(null);
	let activeBlock = $state(0);
	let slotMuscle = $state<Muscle>('back');

	const lookup = (id: string) => app.exercise(id);
	const activeAt = $derived(routine && activeCardId ? locate(routine, activeCardId) : null);
	const activeCard = $derived(
		routine && activeAt ? routine.blocks[activeAt.block].cards[activeAt.card] : null
	);
	const flatIndex = $derived.by(() => {
		if (!routine || !activeCardId) return -1;
		return routine.blocks.flatMap((b) => b.cards).findIndex((c) => c.id === activeCardId);
	});
	const cardCount = $derived(routine ? routine.blocks.reduce((n, b) => n + b.cards.length, 0) : 0);

	function save() {
		if (routine) app.saveRoutine(routine);
	}

	function edit(card: Card) {
		if (sortable.justDropped) return;
		activeCardId = card.id;
		editorOpen = true;
	}

	function openMenu(card: Card) {
		activeCardId = card.id;
		menuOpen = true;
	}

	function act(fn: () => void) {
		fn();
		save();
		menuOpen = false;
		blockMenuOpen = false;
	}

	function addExercises(list: Exercise[]) {
		if (!routine) return;
		addCards(
			routine,
			list.map((e) => newCard(e))
		);
		save();
	}

	function addSlot() {
		if (!routine) return;
		const label = `${MUSCLES.find((m) => m.id === slotMuscle)?.label}, pick one`;
		addCards(routine, [newCard(null, { muscle: slotMuscle, label })]);
		save();
		slotOpen = false;
	}

	function units(kind: 'card' | 'block'): HTMLElement[] {
		return [...(list?.querySelectorAll<HTMLElement>(`[data-unit="${kind}"]`) ?? [])];
	}

	function pressCard(event: PointerEvent, card: Card) {
		const el = event.currentTarget as HTMLElement;
		sortable.press(event, {
			id: card.id,
			el,
			units: units('card'),
			rows: [...(list?.querySelectorAll<HTMLElement>('[data-unit="card"], [data-row]') ?? [])],
			snap: true,
			ondrop: ({ to, snapAfter }) => {
				if (!routine) return;
				dropping = true;
				moveCard(routine, card.id, to, snapAfter);
				save();
				requestAnimationFrame(() => (dropping = false));
			}
		});
	}

	function pressBlock(event: PointerEvent, blockId: string, index: number) {
		const el = (event.currentTarget as HTMLElement).closest<HTMLElement>('[data-unit="block"]');
		if (!el) return;
		sortable.press(event, {
			id: blockId,
			el,
			units: units('block'),
			rows: units('block'),
			snap: false,
			ondrop: ({ to }) => {
				if (!routine) return;
				dropping = true;
				moveBlock(routine, index, to);
				save();
				requestAnimationFrame(() => (dropping = false));
			}
		});
	}

	async function removeRoutine() {
		if (!routine) return;
		app.deleteRoutine(routine.id);
		await goto(resolve('/routines'), { replaceState: true });
	}

	async function duplicate() {
		if (!routine) return;
		const copy = app.duplicateRoutine(routine.id);
		routineMenuOpen = false;
		if (copy) await goto(resolve(`/routine?id=${copy.id}`), { replaceState: true });
	}
</script>

{#if !routine}
	<div class="missing">
		<h1>Routine not found</h1>
		<a class="btn" href={resolve('/routines')}>Back to routines</a>
	</div>
{:else}
	<div class="page" style:--accent={routine.color}>
		<header class="bar">
			<a class="icon-btn" href={resolve('/routines')} aria-label="Back to routines">←</a>
			<span class="eyebrow">Routine</span>
			<button
				type="button"
				class="icon-btn"
				aria-label="Routine menu"
				onclick={() => (routineMenuOpen = true)}
			>
				⋯
			</button>
		</header>

		<div class="title-row">
			<input
				class="name"
				aria-label="Routine name"
				placeholder="Name this routine"
				maxlength="40"
				bind:value={routine.name}
				onchange={save}
			/>
			<button
				type="button"
				class="color-btn"
				style:background={routine.color}
				aria-label={`Color: ${accentName}. Change`}
				aria-haspopup="dialog"
				onclick={() => (colorOpen = true)}
			></button>
		</div>

		<ol class="blocks" bind:this={list} data-sortable aria-label="Cards">
			{#each routine.blocks as block, bi (block.id)}
				{@const superset = block.cards.length > 1}
				<li
					class="block"
					data-unit="block"
					data-id={block.id}
					class:lifted={sortable.dragId === block.id}
					animate:flip={{ duration: dropping ? 0 : 240 }}
				>
					{#if superset}
						<div class="bracket">
							<div
								class="bracket-head"
								data-row
								role="group"
								aria-label="Superset"
								onpointerdown={(e) => pressBlock(e, block.id, bi)}
							>
								<span class="grip" aria-hidden="true">⠿</span>
								<span class="tag">SUPERSET</span>
								<button
									type="button"
									class="icon-btn"
									aria-label="Superset menu"
									onclick={() => {
										activeBlock = bi;
										blockMenuOpen = true;
									}}
								>
									⋯
								</button>
							</div>
							{#each block.cards as card (card.id)}
								<div
									class="unit"
									data-unit="card"
									data-id={card.id}
									role="listitem"
									onpointerdown={(e) => pressCard(e, card)}
								>
									<BuilderCard
										{card}
										lifted={sortable.dragId === card.id}
										snapTarget={sortable.snapId === card.id}
										onopen={() => edit(card)}
										onmenu={() => openMenu(card)}
									/>
								</div>
							{/each}
						</div>
					{:else}
						{@const card = block.cards[0]}
						<div
							class="unit"
							data-unit="card"
							data-id={card.id}
							role="listitem"
							onpointerdown={(e) => pressCard(e, card)}
						>
							<BuilderCard
								{card}
								lifted={sortable.dragId === card.id}
								snapTarget={sortable.snapId === card.id}
								onopen={() => edit(card)}
								onmenu={() => openMenu(card)}
							/>
						</div>
					{/if}
					{#if bi < routine.blocks.length - 1}
						<RestPill
							seconds={block.cards[block.cards.length - 1].restAfterSec}
							{superset}
							onedit={() => {
								activeBlock = bi;
								restOpen = true;
							}}
							onlink={() => {
								linkWithNext(routine, bi);
								save();
							}}
						/>
					{/if}
				</li>
			{/each}
		</ol>

		{#if routine.blocks.length === 0}
			<div class="empty">
				<p class="big">Empty routine</p>
				<p class="muted">
					Add a few exercises. Long press a card to drag it, or drop it on another card's bottom
					edge to make a superset.
				</p>
			</div>
		{:else}
			<p class="hint muted">Long press to drag. Drop on a card's bottom edge to link a superset.</p>
		{/if}

		<div class="add">
			<button type="button" class="btn primary big" onclick={() => (pickerOpen = true)}>
				+ Add exercise
			</button>
			<button type="button" class="btn slot" onclick={() => (slotOpen = true)}>+ Open slot</button>
		</div>
	</div>

	<LibrarySheet bind:open={pickerOpen} onpick={addExercises} />

	<CardEditor
		bind:open={editorOpen}
		card={activeCard}
		inSuperset={!!activeAt && routine.blocks[activeAt.block].cards.length > 1}
		onchange={save}
		onremove={() => {
			if (activeCardId) removeCard(routine, activeCardId);
			save();
			editorOpen = false;
		}}
		onhistory={() => (historyOpen = true)}
	/>

	<HistorySheet bind:open={historyOpen} card={activeCard} target={activeCard?.target ?? null} />

	<Sheet bind:open={menuOpen} title={activeCard ? cardTitle(activeCard, lookup) : 'Card'}>
		{#if activeCard && activeAt}
			{@const inSuperset = routine.blocks[activeAt.block].cards.length > 1}
			<div class="menu">
				<button type="button" class="btn" onclick={() => ((menuOpen = false), (editorOpen = true))}>
					Edit card
				</button>
				<button
					type="button"
					class="btn"
					disabled={flatIndex <= 0}
					onclick={() => act(() => moveCardBy(routine, activeCard.id, -1))}
				>
					Move up
				</button>
				<button
					type="button"
					class="btn"
					disabled={flatIndex >= cardCount - 1}
					onclick={() => act(() => moveCardBy(routine, activeCard.id, 1))}
				>
					Move down
				</button>
				<button
					type="button"
					class="btn"
					disabled={activeAt.block >= routine.blocks.length - 1}
					onclick={() => act(() => linkWithNext(routine, activeAt.block))}
				>
					Link with next
				</button>
				<button
					type="button"
					class="btn"
					disabled={!inSuperset}
					onclick={() => act(() => unlinkCard(routine, activeCard.id))}
				>
					Unlink
				</button>
				{#if activeCard.target}
					<button
						type="button"
						class="btn"
						onclick={() => ((menuOpen = false), (historyOpen = true))}
					>
						History
					</button>
				{/if}
				<button
					type="button"
					class="btn danger"
					onclick={() => act(() => removeCard(routine, activeCard.id))}
				>
					Remove
				</button>
			</div>
		{/if}
	</Sheet>

	<Sheet bind:open={blockMenuOpen} title="Superset">
		<div class="menu">
			<button
				type="button"
				class="btn"
				disabled={activeBlock <= 0}
				onclick={() => act(() => moveBlock(routine, activeBlock, activeBlock - 1))}
			>
				Move up
			</button>
			<button
				type="button"
				class="btn"
				disabled={activeBlock >= routine.blocks.length - 1}
				onclick={() => act(() => moveBlock(routine, activeBlock, activeBlock + 1))}
			>
				Move down
			</button>
			<button
				type="button"
				class="btn"
				disabled={activeBlock >= routine.blocks.length - 1}
				onclick={() => act(() => linkWithNext(routine, activeBlock))}
			>
				Link with next
			</button>
			<button type="button" class="btn" onclick={() => act(() => unlinkAll(routine, activeBlock))}>
				Unlink all
			</button>
		</div>
	</Sheet>

	<Sheet bind:open={restOpen} title="Rest after">
		{#if routine.blocks[activeBlock]}
			{@const last =
				routine.blocks[activeBlock].cards[routine.blocks[activeBlock].cards.length - 1]}
			<div class="rest-edit">
				<Stepper
					label="rest"
					value={last.restAfterSec}
					step={REST_STEP_SEC}
					min={MIN_REST_SEC}
					max={MAX_REST_SEC}
					format={(v: number | null) => clock(v ?? 0)}
					onchange={(v: number | null) => {
						last.restAfterSec = v ?? MIN_REST_SEC;
						save();
					}}
				/>
				<button type="button" class="btn ink" onclick={() => (restOpen = false)}>Done</button>
			</div>
		{/if}
	</Sheet>

	<Sheet bind:open={slotOpen} title="Open slot">
		<div class="menu">
			<p class="muted">Pick a muscle group now and the exercise during the workout.</p>
			<div class="wrap">
				{#each MUSCLES as m (m.id)}
					<button
						type="button"
						class="chip"
						aria-pressed={slotMuscle === m.id}
						onclick={() => (slotMuscle = m.id)}
					>
						{m.label}
					</button>
				{/each}
			</div>
			<button type="button" class="btn primary big" onclick={addSlot}>Add open slot</button>
		</div>
	</Sheet>

	<Sheet bind:open={colorOpen} title="Routine color">
		<div class="colors" role="radiogroup" aria-label="Accent color">
			{#each ACCENTS as accent (accent.id)}
				<button
					type="button"
					role="radio"
					aria-checked={routine.color === accent.hex}
					aria-label={accent.name}
					class="swatch"
					style:background={accent.hex}
					onclick={() => {
						routine.color = accent.hex;
						save();
						colorOpen = false;
					}}
				></button>
			{/each}
		</div>
	</Sheet>

	<Sheet bind:open={routineMenuOpen} title={routine.name || 'Routine'}>
		<div class="menu">
			<button type="button" class="btn" onclick={duplicate}>Duplicate routine</button>
			{#if confirmDelete}
				<p>Delete this routine? Past workouts stay in your history.</p>
				<div class="row-actions">
					<button type="button" class="btn" onclick={() => (confirmDelete = false)}>Keep it</button>
					<button type="button" class="btn danger" onclick={removeRoutine}>Delete</button>
				</div>
			{:else}
				<button type="button" class="btn danger" onclick={() => (confirmDelete = true)}>
					Delete routine
				</button>
			{/if}
		</div>
	</Sheet>
{/if}

<style>
	.missing {
		display: grid;
		gap: 16px;
		justify-items: start;
		padding-top: 40px;
	}

	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: -8px -8px 4px;
	}

	.bar a {
		text-decoration: none;
	}

	.title-row {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 22px;
	}

	.color-btn {
		flex: none;
		width: 48px;
		height: 48px;
		border-radius: 999px;
		border: var(--border);
		box-shadow:
			inset 0 0 0 4px var(--bg),
			var(--shadow);
		transition: transform 160ms var(--spring);
	}

	.color-btn:active {
		transform: scale(0.94);
	}

	@media (hover: hover) {
		.color-btn:hover {
			transform: scale(1.06);
		}
	}

	.name {
		flex: 1;
		min-width: 0;
		width: 100%;
		border: 0;
		border-bottom: 3px solid var(--accent);
		background: transparent;
		font-size: 30px;
		font-weight: 800;
		letter-spacing: -0.02em;
		padding: 4px 0 6px;
		min-height: 52px;
	}

	.name:focus {
		outline: none;
		border-bottom-color: var(--ink);
	}

	.colors {
		display: grid;
		grid-template-columns: repeat(5, 48px);
		justify-content: space-between;
		row-gap: 14px;
		padding: 4px 0 8px;
	}

	.swatch {
		width: 48px;
		height: 48px;
		border-radius: 999px;
		border: 2px solid var(--line);
		box-shadow: inset 0 0 0 4px var(--bg);
		transition: transform 160ms var(--spring);
	}

	.swatch[aria-checked='true'] {
		box-shadow:
			inset 0 0 0 4px var(--bg),
			0 0 0 2px var(--ink);
		transform: scale(1.08);
	}

	.blocks {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.block {
		position: relative;
	}

	.block.lifted {
		z-index: 30;
	}

	.unit {
		position: relative;
		touch-action: pan-y;
	}

	.bracket {
		display: grid;
		gap: 10px;
		padding: 6px 10px 12px;
		border: 2.5px solid var(--line);
		border-radius: calc(var(--radius) + 8px);
		background: color-mix(in srgb, var(--accent) 30%, var(--bg));
	}

	.bracket-head {
		display: flex;
		align-items: center;
		gap: 8px;
		min-height: 44px;
		cursor: grab;
		user-select: none;
		-webkit-user-select: none;
		touch-action: pan-y;
	}

	.grip {
		font-size: 18px;
		color: var(--ink-soft);
	}

	.tag {
		flex: 1;
		font-size: 13px;
		font-weight: 900;
		letter-spacing: 0.14em;
	}

	.empty {
		padding: 28px 20px;
		border: 2px dashed var(--line);
		border-radius: var(--radius);
		display: grid;
		gap: 6px;
		text-align: center;
	}

	.big {
		font-weight: 750;
		font-size: 18px;
	}

	.hint {
		margin-top: 14px;
		font-size: 13px;
		text-align: center;
	}

	.add {
		position: sticky;
		bottom: 0;
		z-index: 5;
		display: flex;
		gap: 10px;
		margin: 20px -16px 0;
		padding: 18px 16px calc(14px + var(--safe-bottom));
		background: linear-gradient(
			to top,
			var(--bg) 70%,
			color-mix(in srgb, var(--bg) 0%, transparent)
		);
	}

	.add .big {
		flex: 1;
		min-width: 0;
	}

	.add .slot {
		flex: none;
		min-height: 60px;
	}

	.menu {
		display: grid;
		gap: 10px;
	}

	.wrap {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.rest-edit {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 12px;
		padding: 8px 0 12px;
	}

	.row-actions {
		display: flex;
		justify-content: space-between;
		gap: 12px;
	}
</style>
