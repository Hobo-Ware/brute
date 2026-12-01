import { formatKg } from '../engine/progression.ts';

export { formatKg };

export function kgLabel(grams: number | null): string {
	return grams === null || grams === 0 ? '-' : `${formatKg(grams)} kg`;
}

export function clock(totalSec: number): string {
	const sec = Math.max(0, Math.round(totalSec));
	return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

export function repsLabel(min: number | null, max: number | null): string {
	if (min === null) return '';
	return max !== null && max !== min ? `${min}-${max}` : String(min);
}

export function duration(ms: number): string {
	const min = Math.max(0, Math.round(ms / 60000));
	if (min < 60) return `${min} min`;
	return `${Math.floor(min / 60)} h ${min % 60} min`;
}

export function tonnes(grams: number): string {
	const kg = grams / 1000;
	return kg >= 10000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg).toLocaleString('en')} kg`;
}

export function shortDate(day: string): string {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d).toLocaleDateString('en', {
		weekday: 'short',
		day: 'numeric',
		month: 'short'
	});
}
