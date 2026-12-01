<script lang="ts">
	import type { Snippet } from 'svelte';
	import { t } from '../i18n/index.svelte.ts';

	interface Props {
		open: boolean;
		title: string;
		onclose?: () => void;
		children: Snippet;
		footer?: Snippet;
		tall?: boolean;
	}

	let { open = $bindable(), title, onclose, children, footer, tall = false }: Props = $props();
	let dialog: HTMLDialogElement | undefined = $state();
	let closing = $state(false);

	$effect(() => {
		if (!dialog) return;
		if (open && !dialog.open) {
			closing = false;
			dialog.showModal();
		} else if (!open && dialog.open) {
			closing = true;
			const node = dialog;
			const finish = () => {
				node.close();
				closing = false;
			};
			if (matchMedia('(prefers-reduced-motion: reduce)').matches) finish();
			else setTimeout(finish, 180);
		}
	});

	function dismiss() {
		open = false;
		onclose?.();
	}

	function onBackdrop(event: MouseEvent) {
		if (event.target === dialog) dismiss();
	}

	function onCancel(event: Event) {
		event.preventDefault();
		dismiss();
	}
</script>

<dialog
	bind:this={dialog}
	class:closing
	class:tall
	aria-label={title}
	onclick={onBackdrop}
	oncancel={onCancel}
>
	<div class="panel">
		<header>
			<h2>{title}</h2>
			<button type="button" class="icon-btn" aria-label={t('sheet.close')} onclick={dismiss}>
				✕
			</button>
		</header>
		<div class="body">
			{#if open || closing}
				{@render children()}
			{/if}
		</div>
		{#if footer && (open || closing)}
			<footer>{@render footer()}</footer>
		{/if}
	</div>
</dialog>

<style>
	dialog {
		position: fixed;
		inset: auto 0 0 0;
		width: min(100%, var(--col));
		max-width: none;
		max-height: min(88dvh, 760px);
		margin: 0 auto;
		padding: 0;
		border: 0;
		background: transparent;
		overflow: visible;
		color: var(--ink);
	}

	dialog.tall {
		height: min(88dvh, 760px);
	}

	dialog::backdrop {
		background: rgb(31 27 22 / 0.42);
		animation: fade 200ms var(--ease);
	}

	dialog.closing::backdrop {
		animation: fade 180ms var(--ease) reverse forwards;
	}

	.panel {
		display: flex;
		flex-direction: column;
		height: 100%;
		max-height: inherit;
		background: var(--bg);
		border: var(--border);
		border-bottom: 0;
		border-radius: 26px 26px 0 0;
		padding-bottom: var(--safe-bottom);
		animation: rise 260ms var(--spring);
	}

	dialog.closing .panel {
		animation: drop 180ms var(--ease) forwards;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		padding: 14px 8px 6px 20px;
	}

	.body {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 6px 20px 20px;
	}

	footer {
		padding: 12px 20px 16px;
		border-top: 2px solid var(--line-soft);
		background: var(--bg);
	}

	@keyframes rise {
		from {
			transform: translateY(100%);
		}
	}

	@keyframes drop {
		to {
			transform: translateY(100%);
		}
	}

	@keyframes fade {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.panel,
		dialog.closing .panel {
			animation: fade 150ms ease-out;
		}
	}
</style>
