export const INK = '#1F1B16';

export const ACCENTS = [
	{ id: 'coral', name: 'Coral', hex: '#FF7A6B' },
	{ id: 'tangerine', name: 'Tangerine', hex: '#FF9F43' },
	{ id: 'sunshine', name: 'Sunshine', hex: '#FFC94A' },
	{ id: 'lime', name: 'Lime', hex: '#B5E655' },
	{ id: 'mint', name: 'Mint', hex: '#5FD3A8' },
	{ id: 'sky', name: 'Sky', hex: '#6EC1FF' },
	{ id: 'periwinkle', name: 'Periwinkle', hex: '#8FA4FF' },
	{ id: 'lilac', name: 'Lilac', hex: '#B79CFF' },
	{ id: 'bubblegum', name: 'Bubblegum', hex: '#FF8FC7' },
	{ id: 'sand', name: 'Sand', hex: '#E8C99B' }
] as const;

export const DEFAULT_ACCENT = ACCENTS[0].hex;

export function normalizeColor(value: string): string {
	const text = value.trim();
	if (/^#[0-9a-fA-F]{6}$/.test(text)) return text.toUpperCase();
	const key = text.toLowerCase();
	return ACCENTS.find((a) => a.id === key)?.hex ?? DEFAULT_ACCENT;
}

function channel(value: number): number {
	const c = value / 255;
	return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
	const n = parseInt(hex.slice(1), 16);
	return (
		0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
	);
}

export function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

export function tint(hex: string, amount: number): string {
	const n = parseInt(hex.slice(1), 16);
	const mix = (c: number) => Math.round(c + (255 - c) * amount);
	const r = mix((n >> 16) & 255);
	const g = mix((n >> 8) & 255);
	const b = mix(n & 255);
	return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0').toUpperCase()}`;
}
