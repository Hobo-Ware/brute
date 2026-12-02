<script lang="ts">
	import Sheet from './Sheet.svelte';
	import { tick } from 'svelte';
	import { app } from '../state/app.svelte.ts';
	import { install } from '../install/install.svelte.ts';
	import { cloud, type CloudFailure } from '../state/cloud.svelte.ts';
	import { agoText } from '../cloud/when.ts';
	import { language, locale, setLanguage, t, type Key, type Lang } from '../i18n/index.svelte.ts';
	import { BackupError } from '../storage/backup.ts';
	import { localDay } from '../state/dates.ts';
	import type { Backup } from '../model/types.ts';

	interface Props {
		open: boolean;
	}

	let { open = $bindable() }: Props = $props();

	let banner = $state('');
	let pending = $state.raw<Backup | null>(null);
	let problems = $state<string[]>([]);
	let confirmReplace = $state(false);
	let confirmClear = $state(false);
	let confirmOff = $state(false);
	let fromCloud = $state(false);
	let notice = $state('');
	let fileInput: HTMLInputElement | undefined = $state();
	let previewBox: HTMLElement | undefined = $state();

	const CLOUD_ERRORS: Record<CloudFailure, Key> = {
		failed: 'cloud.errorFailed',
		none: 'cloud.errorNone',
		cancelled: 'cloud.errorCancelled',
		locked: 'cloud.errorLocked',
		signedOut: 'cloud.errorSignedOut',
		tooBig: 'cloud.errorTooBig'
	};

	$effect(() => {
		if (open) {
			banner = app.goalBanner;
			pending = null;
			problems = [];
			confirmReplace = false;
			confirmClear = false;
			confirmOff = false;
			fromCloud = false;
			notice = '';
		}
	});

	function exportNow() {
		const now = new Date();
		const data = JSON.stringify(app.backup(now), null, 2);
		const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
		const a = document.createElement('a');
		a.href = url;
		a.download = `brute-backup-${localDay(now)}.json`;
		document.body.append(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1000);
		app.markExported(now);
		notice = t('menu.saved');
	}

	async function chooseFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		pending = null;
		fromCloud = false;
		problems = [];
		notice = '';
		if (!file) return;
		try {
			pending = app.parseImport(await file.text());
		} catch (e) {
			problems = e instanceof BackupError ? e.problems : [t('menu.unreadable')];
		}
	}

	async function apply(mode: 'merge' | 'replace') {
		if (!pending) return;
		const adopt = fromCloud;
		await app.importBackup(pending, mode);
		if (adopt) await cloud.adoptRestore();
		notice = mode === 'replace' ? t('menu.replaced') : t('menu.merged');
		pending = null;
		fromCloud = false;
		confirmReplace = false;
	}

	async function restoreFromCloud() {
		pending = null;
		problems = [];
		notice = '';
		const backup = await cloud.restore();
		if (!backup) return;
		pending = backup;
		fromCloud = true;
		await tick();
		previewBox?.scrollIntoView({ block: 'nearest' });
	}

	async function turnOff() {
		await cloud.turnOff();
		confirmOff = false;
	}

	async function clearAll() {
		await app.clearEverything();
		await cloud.load();
		confirmClear = false;
		notice = t('menu.cleared');
	}

	const LANGUAGES: { lang: Lang; label: string }[] = [
		{ lang: 'en', label: 'English' },
		{ lang: 'ru', label: 'Русский' }
	];

	function pickLanguage(lang: Lang) {
		setLanguage(lang);
		app.saveSettings({ language: lang });
	}

	const customCount = $derived(pending ? pending.exercises.filter((e) => e.custom).length : 0);
</script>

<Sheet bind:open title={t('menu.title')} tall>
	<div class="menu">
		{#if install.available}
			<section class="group">
				<span class="eyebrow">{t('install.menu')}</span>
				<p class="muted small">{t('install.hint')}</p>
				<button type="button" class="btn primary" onclick={() => install.install()}>
					{t('install.menuButton')}
				</button>
			</section>
		{/if}

		<section class="group">
			<label class="field">
				<span>{t('menu.goal')}</span>
				<textarea
					class="input area"
					rows="2"
					maxlength="140"
					placeholder={t('menu.goalPlaceholder')}
					bind:value={banner}
					onchange={() => app.setGoalBanner(banner.trim())}></textarea>
			</label>
			<p class="muted small">{t('menu.goalHint')}</p>
		</section>

		<section class="group">
			<span class="eyebrow">{t('menu.language')}</span>
			<div class="langs">
				{#each LANGUAGES as option (option.lang)}
					<button
						type="button"
						class="chip"
						lang={option.lang}
						aria-pressed={language.current === option.lang}
						onclick={() => pickLanguage(option.lang)}
					>
						{option.label}
					</button>
				{/each}
			</div>
		</section>

		<section class="group">
			<span class="eyebrow">{t('menu.sound')}</span>
			<button
				type="button"
				class="toggle"
				role="switch"
				aria-checked={app.settings.soundOn}
				onclick={() => app.saveSettings({ soundOn: !app.settings.soundOn })}
			>
				<span>{t('menu.soundToggle')}</span>
				<span class="knob" aria-hidden="true"></span>
			</button>
		</section>

		<section class="group">
			<span class="eyebrow">{t('cloud.title')}</span>
			{#if !cloud.available}
				<p class="muted small">{t('cloud.unsupported')}</p>
			{:else}
				{#if !cloud.enabled}
					<p class="muted small">{t('cloud.offHint')}</p>
					<button
						type="button"
						class="btn primary"
						disabled={cloud.busy !== null}
						onclick={() => cloud.turnOn()}
					>
						{cloud.busy === 'on' ? t('cloud.working') : t('cloud.turnOn')}
					</button>
					<button
						type="button"
						class="btn"
						disabled={cloud.busy !== null}
						onclick={restoreFromCloud}
					>
						{cloud.busy === 'restore' ? t('cloud.working') : t('cloud.restore')}
					</button>
				{:else}
					<p class="small">
						{cloud.lastBackupAt
							? t('cloud.last', { when: agoText(cloud.lastBackupAt, new Date(), locale()) })
							: t('cloud.never')}
					</p>
					<p class="muted small">
						{cloud.encrypted ? t('cloud.encrypted') : t('cloud.notEncrypted')}
					</p>
					<button
						type="button"
						class="btn"
						disabled={cloud.busy !== null}
						onclick={() => cloud.backUpNow()}
					>
						{cloud.busy === 'backup' ? t('cloud.working') : t('cloud.backUpNow')}
					</button>
					{#if confirmOff}
						<p>{t('cloud.turnOffAsk')}</p>
						<div class="row">
							<button type="button" class="btn" onclick={() => (confirmOff = false)}>
								{t('menu.cancel')}
							</button>
							<button
								type="button"
								class="btn danger"
								disabled={cloud.busy !== null}
								onclick={turnOff}
							>
								{cloud.busy === 'off' ? t('cloud.working') : t('cloud.turnOffYes')}
							</button>
						</div>
					{:else}
						<button
							type="button"
							class="btn ghost"
							disabled={cloud.busy !== null}
							onclick={() => (confirmOff = true)}
						>
							{t('cloud.turnOff')}
						</button>
					{/if}
				{/if}
				<p class="muted small status" role="status">
					{cloud.error ? t(CLOUD_ERRORS[cloud.error]) : ''}
				</p>
			{/if}
		</section>

		<section class="group">
			<span class="eyebrow">{t('menu.backup')}</span>
			<button type="button" class="btn" onclick={exportNow}>
				{t('menu.export')}
			</button>
			<button type="button" class="btn" onclick={() => fileInput?.click()}>
				{t('menu.import')}
			</button>
			<input
				bind:this={fileInput}
				class="sr-only"
				type="file"
				accept="application/json,.json"
				aria-label={t('menu.file')}
				onchange={chooseFile}
			/>
			{#if problems.length}
				<div class="alert" role="alert">
					<strong>{t('menu.badFile')}</strong>
					<ul>
						{#each problems as p (p)}<li>{p}</li>{/each}
					</ul>
				</div>
			{/if}
			{#if pending}
				<div class="preview" role="status" bind:this={previewBox}>
					<strong>{t('menu.holds')}</strong>
					<ul>
						<li>{t('menu.routines', { count: pending.routines.length })}</li>
						<li>{t('menu.customs', { count: customCount })}</li>
						<li>{t('menu.workouts', { count: pending.sessions.length })}</li>
						{#if pending.exportedAt}<li>
								{t('menu.made', { date: pending.exportedAt.slice(0, 10) })}
							</li>{/if}
					</ul>
					{#if confirmReplace}
						<p>{t('menu.replaceAsk')}</p>
						<div class="row">
							<button type="button" class="btn" onclick={() => (confirmReplace = false)}>
								{t('menu.cancel')}
							</button>
							<button type="button" class="btn danger" onclick={() => apply('replace')}>
								{t('menu.replaceYes')}
							</button>
						</div>
					{:else}
						<div class="row">
							<button type="button" class="btn primary" onclick={() => apply('merge')}>
								{t('menu.merge')}
							</button>
							<button type="button" class="btn" onclick={() => (confirmReplace = true)}>
								{t('menu.replace')}
							</button>
						</div>
						<p class="muted small">{t('menu.mergeHint')}</p>
					{/if}
				</div>
			{/if}
		</section>

		{#if notice}<p class="notice" role="status">{notice}</p>{/if}

		<section class="group">
			<span class="eyebrow">{t('menu.data')}</span>
			{#if confirmClear}
				<p>{t('menu.clearAsk')}</p>
				<div class="row">
					<button type="button" class="btn" onclick={() => (confirmClear = false)}>
						{t('menu.cancel')}
					</button>
					<button type="button" class="btn danger" onclick={clearAll}>
						{t('menu.clearYes')}
					</button>
				</div>
			{:else}
				<button type="button" class="btn danger" onclick={() => (confirmClear = true)}>
					{t('menu.clear')}
				</button>
			{/if}
		</section>
	</div>
</Sheet>

<style>
	.menu {
		display: grid;
		gap: 26px;
	}

	.langs {
		display: flex;
		gap: 8px;
	}

	.langs .chip {
		flex: 1;
		justify-content: center;
		text-align: center;
	}

	.group {
		display: grid;
		gap: 10px;
	}

	.area {
		padding: 12px 14px;
		resize: none;
		min-height: 76px;
	}

	.small {
		font-size: 13px;
	}

	.status:empty {
		display: none;
	}

	.toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 56px;
		padding: 0 16px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
		font-weight: 650;
	}

	.knob {
		position: relative;
		width: 52px;
		height: 30px;
		border-radius: 999px;
		border: 2px solid var(--line);
		background: var(--wash);
		transition: background-color 160ms var(--ease);
	}

	.knob::after {
		content: '';
		position: absolute;
		top: 2px;
		left: 2px;
		width: 22px;
		height: 22px;
		border-radius: 999px;
		background: var(--ink);
		transition: transform 200ms var(--spring);
	}

	.toggle[aria-checked='true'] .knob {
		background: #5fd3a8;
	}

	.toggle[aria-checked='true'] .knob::after {
		transform: translateX(22px);
	}

	.alert,
	.preview {
		display: grid;
		gap: 8px;
		padding: 14px;
		border: var(--border);
		border-radius: var(--radius-sm);
		background: var(--paper);
	}

	.alert {
		background: #ffe3de;
	}

	ul {
		margin: 0;
		padding-left: 20px;
	}

	.row {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
	}

	.notice {
		font-weight: 700;
		padding: 12px 14px;
		border-radius: var(--radius-sm);
		background: #dff7ec;
		border: var(--border);
	}
</style>
