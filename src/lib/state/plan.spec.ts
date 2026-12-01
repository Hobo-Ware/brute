import { describe, expect, it } from 'vitest';
import type { Schedule, Session } from '../model/types.ts';
import { plannedFor, setUsual, weekStart } from './dates.ts';
import { canDrop, movePlan, weekView } from './plan.ts';

const WED = new Date(2026, 2, 4, 12);
const week = weekStart(WED);
const nextWeek = weekStart(new Date(2026, 2, 11, 12));

function schedule(): Schedule {
	return { usual: { 0: 'legs', 2: 'push', 4: 'pull' }, overrides: {} };
}

function finishedOn(day: string, routineId: string): Session {
	return {
		id: day,
		routineId,
		routineName: routineId,
		color: '#FF7A6B',
		date: day,
		startedAt: `${day}T10:00:00.000Z`,
		finishedAt: `${day}T11:00:00.000Z`,
		restEndsAt: null,
		blocks: []
	};
}

describe('this week', () => {
	it('starts on Monday and marks past planned days with no workout as missed', () => {
		const days = weekView(schedule(), [], WED);
		expect(week).toBe('2026-03-02');
		expect(days.map((d) => d.day)).toEqual([
			'2026-03-02',
			'2026-03-03',
			'2026-03-04',
			'2026-03-05',
			'2026-03-06',
			'2026-03-07',
			'2026-03-08'
		]);
		expect(days[0].missed).toBe(true);
		expect(days[2].today).toBe(true);
		expect(days[2].missed).toBe(false);
	});

	it('shows a finished day as finished, not missed', () => {
		const days = weekView(schedule(), [finishedOn('2026-03-02', 'legs')], WED);
		expect(days[0].finished?.routineId).toBe('legs');
		expect(days[0].missed).toBe(false);
	});

	it('dragging changes this week only, and next week follows the usual week', () => {
		const s = schedule();
		const days = weekView(s, [], WED);
		expect(movePlan(s, week, days[4], days[5])).toBe(true);
		expect(plannedFor(s, week, 5)).toBe('pull');
		expect(plannedFor(s, week, 4)).toBeNull();
		expect(plannedFor(s, nextWeek, 4)).toBe('pull');
		expect(plannedFor(s, nextWeek, 5)).toBeNull();
	});

	it('dropping on a planned day swaps the two', () => {
		const s = schedule();
		const days = weekView(s, [], WED);
		movePlan(s, week, days[2], days[4]);
		expect(plannedFor(s, week, 2)).toBe('pull');
		expect(plannedFor(s, week, 4)).toBe('push');
	});

	it('a missed pill can go to today or later, never to the past', () => {
		const s = schedule();
		const days = weekView(s, [], WED);
		expect(canDrop(days[0], days[1])).toBe(false);
		expect(canDrop(days[0], days[2])).toBe(true);
		expect(canDrop(days[0], days[6])).toBe(true);
	});

	it('a finished workout cannot move and nothing can be dropped on it', () => {
		const s = schedule();
		const today = finishedOn('2026-03-04', 'push');
		const days = weekView(s, [today], WED);
		expect(canDrop(days[2], days[3])).toBe(false);
		expect(canDrop(days[4], days[2])).toBe(false);
	});

	it('"Every week" changes the usual week and clears this week’s override for that day', () => {
		const s = schedule();
		const days = weekView(s, [], WED);
		movePlan(s, week, days[4], days[5]);
		setUsual(s, week, 5, 'legs');
		expect(plannedFor(s, week, 5)).toBe('legs');
		expect(plannedFor(s, nextWeek, 5)).toBe('legs');
	});
});
