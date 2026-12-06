import type { Schedule, Weekday } from '../model/types.ts';

const pad = (n: number) => String(n).padStart(2, '0');

export function localDay(d: Date): string {
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseDay(day: string): Date {
	const [y, m, d] = day.split('-').map(Number);
	return new Date(y, m - 1, d);
}

export function weekdayIndex(d: Date): Weekday {
	return ((d.getDay() + 6) % 7) as Weekday;
}

export function addDays(d: Date, n: number): Date {
	return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}

export function weekStart(d: Date): string {
	return localDay(addDays(d, -weekdayIndex(d)));
}

export function weekDays(d: Date): string[] {
	const monday = addDays(d, -weekdayIndex(d));
	return Array.from({ length: 7 }, (_, i) => localDay(addDays(monday, i)));
}

export function plannedFor(schedule: Schedule, week: string, day: Weekday): string | null {
	const override = schedule.overrides[week];
	if (override && day in override) return override[day] ?? null;
	return schedule.usual[day] ?? null;
}

export function setOverride(
	schedule: Schedule,
	week: string,
	day: Weekday,
	routineId: string | null
): void {
	schedule.overrides[week] ??= {};
	schedule.overrides[week][day] = routineId;
}

export function setUsual(
	schedule: Schedule,
	week: string,
	day: Weekday,
	routineId: string | null
): void {
	if (routineId) schedule.usual[day] = routineId;
	else delete schedule.usual[day];
	if (schedule.overrides[week]) delete schedule.overrides[week][day];
}

export function firstOfMonth(d: Date, offset = 0): Date {
	return new Date(d.getFullYear(), d.getMonth() + offset, 1);
}

export function weekOffset(from: Date, to: Date): number {
	const days =
		(parseDay(weekStart(to)).getTime() - parseDay(weekStart(from)).getTime()) / 86_400_000;
	return Math.round(days / 7);
}
