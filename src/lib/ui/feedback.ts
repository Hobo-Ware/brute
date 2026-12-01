import confetti from 'canvas-confetti';
import { tint } from '../model/colors.ts';

export function reducedMotion(): boolean {
	return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function vibrate(pattern: number | number[]): void {
	try {
		if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
	} catch {
		return;
	}
}

let audio: AudioContext | null = null;

export function chime(): void {
	try {
		audio ??= new AudioContext();
		const ctx = audio;
		const now = ctx.currentTime;
		for (const [i, freq] of [660, 880].entries()) {
			const osc = ctx.createOscillator();
			const gain = ctx.createGain();
			osc.type = 'sine';
			osc.frequency.value = freq;
			const t = now + i * 0.14;
			gain.gain.setValueAtTime(0, t);
			gain.gain.linearRampToValueAtTime(0.12, t + 0.02);
			gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
			osc.connect(gain).connect(ctx.destination);
			osc.start(t);
			osc.stop(t + 0.4);
		}
	} catch {
		return;
	}
}

export function burst(color: string, origin: { x: number; y: number }): void {
	if (reducedMotion()) return;
	void confetti({
		particleCount: 70,
		spread: 75,
		startVelocity: 32,
		ticks: 140,
		scalar: 0.9,
		origin,
		colors: [color, tint(color, 0.35), '#1F1B16', '#FFFFFF'],
		disableForReducedMotion: true
	});
}
