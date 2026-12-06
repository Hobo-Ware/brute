import type { Schedule, Session, Weekday } from '../model/types.ts';
import { addDays, localDay, plannedFor, setOverride, weekDays, weekStart } from './dates.ts';

export interface DayInfo {
	day: string;
	index: Weekday;
	routineId: string | null;
	finished: Session | null;
	past: boolean;
	today: boolean;
	missed: boolean;
}

export interface MonthDay extends DayInfo {
	inMonth: boolean;
}

interface ViewInput {
	schedule: Schedule;
	sessions: readonly Session[];
	now: Date;
	shown: Date;
}

export function weekView({ schedule, sessions, now, shown }: ViewInput): DayInfo[] {
	const today = localDay(now);
	const week = weekStart(shown);
	const pastWeek = week < weekStart(now);
	return weekDays(shown).map((day, i) => {
		const index = i as Weekday;
		const routineId = pastWeek ? null : plannedFor(schedule, week, index);
		const finished =
			sessions
				.filter((s) => s.date === day && s.finishedAt)
				.sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))[0] ?? null;
		const past = day < today;
		return {
			day,
			index,
			routineId,
			finished,
			past,
			today: day === today,
			missed: past && routineId !== null && finished === null
		};
	});
}

export function monthView(input: ViewInput): MonthDay[] {
	const year = input.shown.getFullYear();
	const monthIndex = input.shown.getMonth();
	const month = localDay(new Date(year, monthIndex, 1)).slice(0, 7);
	const lastDay = localDay(new Date(year, monthIndex + 1, 0));
	const days: MonthDay[] = [];
	for (let d = new Date(year, monthIndex, 1); weekStart(d) <= lastDay; d = addDays(d, 7)) {
		for (const day of weekView({ ...input, shown: d })) {
			days.push({ ...day, inMonth: day.day.startsWith(month) });
		}
	}
	return days;
}

export function canDrag(from: DayInfo): boolean {
	return from.routineId !== null && from.finished === null;
}

export function canDrop(from: DayInfo, to: DayInfo): boolean {
	return canDrag(from) && from.day !== to.day && !to.past && to.finished === null;
}

export function movePlan(schedule: Schedule, week: string, from: DayInfo, to: DayInfo): boolean {
	if (!canDrop(from, to)) return false;
	setOverride(schedule, week, to.index, from.routineId);
	setOverride(schedule, week, from.index, to.routineId);
	return true;
}
