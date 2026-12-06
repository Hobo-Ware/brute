import { locale } from './index.svelte.ts';

type DayStyle = 'narrow' | 'short' | 'long';

export function weekdayName(index: number, style: DayStyle): string {
	return new Intl.DateTimeFormat(locale(), { weekday: style }).format(new Date(2024, 0, 1 + index));
}

export function dayMonth(day: string): string {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d).toLocaleDateString(locale(), { day: 'numeric', month: 'short' });
}

export function shortDate(day: string): string {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d).toLocaleDateString(locale(), {
		weekday: 'short',
		day: 'numeric',
		month: 'short'
	});
}

export function dayMonthYear(day: string): string {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d).toLocaleDateString(locale(), {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
}

export function monthName(d: Date): string {
	return new Intl.DateTimeFormat(locale(), { month: 'long' }).format(d);
}
