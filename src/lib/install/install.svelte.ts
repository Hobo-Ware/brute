import { installKind, type InstallKind } from './kind.ts';

interface PromptEvent extends Event {
	prompt(): Promise<void>;
	userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

class InstallState {
	kind = $state<InstallKind>('none');
	howToOpen = $state(false);
	#prompt: PromptEvent | null = null;

	get available(): boolean {
		return this.kind === 'prompt' || this.kind === 'ios';
	}

	watch(): void {
		const standalone = matchMedia('(display-mode: standalone)');
		const refresh = () => {
			this.kind = installKind({
				standalone:
					standalone.matches ||
					(navigator as Navigator & { standalone?: boolean }).standalone === true,
				userAgent: navigator.userAgent,
				maxTouchPoints: navigator.maxTouchPoints,
				hasPrompt: this.#prompt !== null
			});
		};
		addEventListener('beforeinstallprompt', (event) => {
			event.preventDefault();
			this.#prompt = event as PromptEvent;
			refresh();
		});
		addEventListener('appinstalled', () => {
			this.#prompt = null;
			this.kind = 'installed';
		});
		standalone.addEventListener('change', refresh);
		refresh();
	}

	async install(): Promise<void> {
		if (this.kind === 'ios') {
			this.howToOpen = true;
			return;
		}
		const prompt = this.#prompt;
		if (!prompt) return;
		await prompt.prompt();
		const { outcome } = await prompt.userChoice;
		this.#prompt = null;
		this.kind = outcome === 'accepted' ? 'installed' : 'none';
	}
}

export const install = new InstallState();
