import { dayMonth, shortDate } from '../i18n/dates.ts';
import { formatKg, formatNumber, t } from '../i18n/index.svelte.ts';

export { formatKg, shortDate, dayMonth };

export function kgLabel(grams: number | null): string {
	return grams === null || grams === 0 ? '-' : t('fmt.kg', { n: formatKg(grams) });
}

export function clock(totalSec: number): string {
	const sec = Math.max(0, Math.round(totalSec));
	return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function parseDecimal(text: string): number | null {
	const cleaned = text.trim().replace(',', '.');
	if (cleaned === '') return null;
	const n = Number(cleaned);
	return Number.isFinite(n) ? n : null;
}

export function repsLabel(min: number | null, max: number | null): string {
	if (min === null) return '';
	return max !== null && max !== min ? `${min}-${max}` : String(min);
}

export function minutesText(min: number): string {
	return t('fmt.min', { n: min });
}

export function secondsText(sec: number): string {
	return t('fmt.sec', { n: sec });
}

export function duration(ms: number): string {
	const min = Math.max(0, Math.round(ms / 60000));
	if (min < 60) return minutesText(min);
	return t('fmt.hours', { h: Math.floor(min / 60), m: min % 60 });
}

export function tonnesParts(grams: number): [string, string] {
	const kg = grams / 1000;
	return kg >= 10000
		? [formatNumber(kg / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), t('unit.t')]
		: [formatNumber(Math.round(kg)), t('unit.kg')];
}
