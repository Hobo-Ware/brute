export type InstallKind = 'installed' | 'prompt' | 'ios' | 'none';

export interface InstallEnv {
	standalone: boolean;
	userAgent: string;
	maxTouchPoints: number;
	hasPrompt: boolean;
}

export function isAppleTouch(userAgent: string, maxTouchPoints: number): boolean {
	if (/iPhone|iPad|iPod/.test(userAgent)) return true;
	return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function installKind(env: InstallEnv): InstallKind {
	if (env.standalone) return 'installed';
	if (env.hasPrompt) return 'prompt';
	if (isAppleTouch(env.userAgent, env.maxTouchPoints)) return 'ios';
	return 'none';
}
