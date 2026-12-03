export interface FloatView {
	label: string;
	time: string;
	ratio: number;
	next: string;
	go: boolean;
}

interface FloatHooks {
	view: () => FloatView | null;
	onskip: () => void;
}

const W = 480;
const H = 300;
const INK = '#1f1b16';
const PAPER = '#faf8f5';
const GO = '#5cd3a3';
const ACCENT = '#ff7a6b';
const TRACK = '#3a342c';
const FONT = "Rubik, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

export function canFloat(): boolean {
	if (typeof document === 'undefined' || !document.pictureInPictureEnabled) return false;
	if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return false;
	return typeof HTMLCanvasElement.prototype.captureStream === 'function';
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number): string {
	if (ctx.measureText(text).width <= max) return text;
	let cut = text;
	while (cut.length > 1 && ctx.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1);
	return `${cut.trimEnd()}…`;
}

function paint(ctx: CanvasRenderingContext2D, view: FloatView): void {
	ctx.fillStyle = view.go ? GO : INK;
	ctx.fillRect(0, 0, W, H);
	const ink = view.go ? INK : PAPER;
	ctx.textAlign = 'center';
	ctx.textBaseline = 'middle';
	ctx.fillStyle = ink;
	ctx.globalAlpha = 0.75;
	ctx.font = `800 26px ${FONT}`;
	ctx.fillText(fit(ctx, view.label.toUpperCase(), W - 48), W / 2, 62);
	ctx.globalAlpha = 1;
	ctx.font = `900 120px ${FONT}`;
	ctx.fillText(fit(ctx, view.time, W - 32), W / 2, 150);
	if (view.next) {
		ctx.globalAlpha = 0.85;
		ctx.font = `600 26px ${FONT}`;
		ctx.fillText(fit(ctx, view.next, W - 48), W / 2, 238);
		ctx.globalAlpha = 1;
	}
	if (view.go) return;
	ctx.fillStyle = TRACK;
	ctx.fillRect(0, H - 14, W, 14);
	ctx.fillStyle = ACCENT;
	ctx.fillRect(0, H - 14, W * Math.min(1, Math.max(0, view.ratio)), 14);
}

function tickWorker(): Worker | null {
	try {
		const code = 'setInterval(() => postMessage(0), 500);';
		const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
		const worker = new Worker(url);
		URL.revokeObjectURL(url);
		return worker;
	} catch {
		return null;
	}
}

export class FloatTimer {
	#hooks: FloatHooks;
	#ctx: CanvasRenderingContext2D | null = null;
	#video: HTMLVideoElement | null = null;
	#ticker: Worker | null = null;

	constructor(hooks: FloatHooks) {
		this.#hooks = hooks;
	}

	get open(): boolean {
		return this.#video !== null && document.pictureInPictureElement === this.#video;
	}

	#ensure(): HTMLVideoElement | null {
		if (this.#video) return this.#video;
		const canvas = document.createElement('canvas');
		canvas.width = W;
		canvas.height = H;
		const ctx = canvas.getContext('2d');
		if (!ctx) return null;
		const video = document.createElement('video');
		video.muted = true;
		video.playsInline = true;
		video.setAttribute('aria-hidden', 'true');
		video.width = W / 4;
		video.height = H / 4;
		video.style.cssText = `position:fixed;left:0;top:0;width:${W / 4}px;height:${H / 4}px;opacity:0;pointer-events:none`;
		video.srcObject = canvas.captureStream();
		video.addEventListener('leavepictureinpicture', () => this.#stopTicks());
		document.body.append(video);
		this.#ctx = ctx;
		this.#video = video;
		this.#mediaHandlers();
		this.draw();
		return video;
	}

	#mediaHandlers(): void {
		if (!('mediaSession' in navigator)) return;
		const session = navigator.mediaSession;
		const set = (action: string, handler: () => void) => {
			try {
				session.setActionHandler(action as MediaSessionAction, handler);
			} catch {
				return;
			}
		};
		set('nexttrack', () => this.#hooks.onskip());
		set('pause', () => void this.#video?.play().catch(() => undefined));
		set('enterpictureinpicture', () => void this.show());
	}

	#startTicks(): void {
		if (this.#ticker) return;
		this.#ticker = tickWorker();
		if (this.#ticker) this.#ticker.onmessage = () => this.draw();
	}

	#stopTicks(): void {
		this.#ticker?.terminate();
		this.#ticker = null;
	}

	draw(): void {
		const view = this.#hooks.view();
		if (!this.#ctx || !view) return;
		paint(this.#ctx, view);
	}

	async prepare(): Promise<void> {
		const video = this.#ensure();
		await video?.play().catch(() => undefined);
	}

	async show(): Promise<boolean> {
		const video = this.#ensure();
		if (!video) return false;
		try {
			this.draw();
			const ready = video.readyState >= HTMLMediaElement.HAVE_METADATA;
			if (!ready) await video.play();
			const request = video.requestPictureInPicture();
			if (video.paused) void video.play().catch(() => undefined);
			await request;
			this.#startTicks();
			return true;
		} catch {
			return false;
		}
	}

	async close(): Promise<void> {
		this.#stopTicks();
		if (this.open) await document.exitPictureInPicture().catch(() => undefined);
		if ('mediaSession' in navigator) {
			for (const action of ['nexttrack', 'pause', 'enterpictureinpicture']) {
				try {
					navigator.mediaSession.setActionHandler(action as MediaSessionAction, null);
				} catch {
					continue;
				}
			}
		}
		const stream = this.#video?.srcObject;
		if (stream instanceof MediaStream) stream.getTracks().forEach((track) => track.stop());
		this.#video?.remove();
		this.#video = null;
		this.#ctx = null;
	}
}
