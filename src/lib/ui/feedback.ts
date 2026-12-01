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

function starPoints(cx: number, cy: number, spikes: number, outer: number, inner: number): string {
	const points: string[] = [];
	for (let i = 0; i < spikes * 2; i++) {
		const r = i % 2 === 0 ? outer * (0.86 + ((i * 37) % 13) / 60) : inner;
		const a = (Math.PI * i) / spikes - Math.PI / 2;
		points.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
	}
	return points.join(' ');
}

export const POW_MS = 1700;

export function pow(color: string, x: number, y: number): void {
	if (reducedMotion()) return;
	const size = 220;
	const el = document.createElement('div');
	el.setAttribute('aria-hidden', 'true');
	el.style.cssText = `position:fixed;left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;pointer-events:none;z-index:60`;
	el.innerHTML = `<svg viewBox="0 0 220 220" width="${size}" height="${size}">
		<defs><pattern id="dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="4.5" cy="4.5" r="2.4" fill="#1F1B16" opacity="0.28"/></pattern></defs>
		<polygon points="${starPoints(110, 110, 14, 104, 62)}" fill="#FFC94A" stroke="#1F1B16" stroke-width="5" stroke-linejoin="round"/>
		<polygon points="${starPoints(110, 110, 11, 78, 50)}" fill="${color}" stroke="#1F1B16" stroke-width="4" stroke-linejoin="round"/>
		<polygon points="${starPoints(110, 110, 11, 78, 50)}" fill="url(#dots)"/>
		<text x="110" y="126" text-anchor="middle" font-family="Rubik, sans-serif" font-weight="900" font-size="46" fill="#FFFFFF" stroke="#1F1B16" stroke-width="7" paint-order="stroke" transform="rotate(-8 110 110)">POW!</text>
	</svg>`;
	document.body.append(el);
	const anim = el.animate(
		[
			{
				transform: 'scale(0.2) rotate(-20deg)',
				opacity: 0,
				easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)'
			},
			{ transform: 'scale(1.12) rotate(4deg)', opacity: 1, offset: 0.16, easing: 'ease-out' },
			{ transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.28, easing: 'ease-in-out' },
			{ transform: 'scale(1.04) rotate(-1deg)', opacity: 1, offset: 0.55, easing: 'ease-in-out' },
			{ transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.78, easing: 'ease-in' },
			{ transform: 'scale(1.3) rotate(2deg)', opacity: 0 }
		],
		{ duration: POW_MS }
	);
	anim.onfinish = () => el.remove();
	void confetti({
		particleCount: 60,
		spread: 360,
		startVelocity: 26,
		gravity: 0.6,
		ticks: 180,
		scalar: 0.8,
		shapes: ['circle'],
		origin: { x: x / window.innerWidth, y: y / window.innerHeight },
		colors: [color, tint(color, 0.3), '#1F1B16'],
		disableForReducedMotion: true
	});
}

export function burst(color: string, origin: { x: number; y: number }): void {
	if (reducedMotion()) return;
	void confetti({
		particleCount: 90,
		spread: 90,
		startVelocity: 38,
		ticks: 160,
		scalar: 0.9,
		origin,
		colors: [color, tint(color, 0.35), '#1F1B16', '#FFFFFF'],
		disableForReducedMotion: true
	});
}
