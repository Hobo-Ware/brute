import { ACCENTS } from '../model/colors.ts';
import type { BodyDay, Phase, PhaseKind, PhaseTargets } from '../model/types.ts';
import { addDays, localDay, parseDay, weekStart } from '../state/dates.ts';

export const PHASE_KINDS: readonly PhaseKind[] = [
	'deficit',
	'gain',
	'recomp',
	'maintenance',
	'recovery'
];

const PHASE_ACCENT: Record<PhaseKind, string> = {
	deficit: 'sky',
	gain: 'tangerine',
	recomp: 'lilac',
	maintenance: 'mint',
	recovery: 'sand'
};

export function phaseColor(kind: PhaseKind): string {
	return ACCENTS.find((a) => a.id === PHASE_ACCENT[kind])!.hex;
}

export const MEASUREMENTS = [
	{ id: 'waist', key: 'waistMm' },
	{ id: 'hips', key: 'hipsMm' },
	{ id: 'chest', key: 'chestMm' },
	{ id: 'thigh', key: 'thighMm' },
	{ id: 'arm', key: 'armMm' }
] as const;

export type MeasurementId = (typeof MEASUREMENTS)[number]['id'];
export type MeasurementKey = (typeof MEASUREMENTS)[number]['key'];

export const KCAL_BOUNDS = { min: 800, max: 6000, step: 50 } as const;
export const KCAL_TOLERANCE_PCT = 5;
export const WEIGHT_TOLERANCE_G = 1000;
export const VERDICT_MIN_DAYS = 3;
const MIN_TREND_SPAN_G = 1000;

export function emptyPhaseTargets(): PhaseTargets {
	return { deficit: null, gain: null, recomp: null, maintenance: null, recovery: null };
}

export function emptyDay(date: string): BodyDay {
	return {
		date,
		weightG: null,
		kcal: null,
		waistMm: null,
		hipsMm: null,
		chestMm: null,
		thighMm: null,
		armMm: null
	};
}

export function hasData(day: BodyDay): boolean {
	return day.weightG !== null || day.kcal !== null || MEASUREMENTS.some((m) => day[m.key] !== null);
}

function dayNumber(day: string): number {
	const [y, m, d] = day.split('-').map(Number);
	return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function dayCount(from: string, to: string): number {
	return Math.max(0, dayNumber(to) - dayNumber(from) + 1);
}

export function previousDay(day: string): string {
	return localDay(addDays(parseDay(day), -1));
}

export function currentPhase(phases: readonly Phase[]): Phase | null {
	const open = phases.filter((p) => p.endDate === null);
	if (open.length === 0) return null;
	return open.reduce((a, b) => (b.startDate >= a.startDate ? b : a));
}

export function startPhase(
	phases: readonly Phase[],
	kind: PhaseKind,
	today: string,
	id: string
): Phase[] {
	const current = currentPhase(phases);
	if (!current) return [...phases, { id, kind, startDate: today, endDate: null }];
	if (current.kind === kind) return [...phases];
	if (current.startDate >= today) {
		return phases.map((p) => (p.id === current.id ? { ...p, kind } : p));
	}
	return [
		...phases.map((p) => (p.id === current.id ? { ...p, endDate: previousDay(today) } : p)),
		{ id, kind, startDate: today, endDate: null }
	];
}

export function phaseOn(phases: readonly Phase[], date: string): Phase | null {
	return (
		phases.find((p) => date >= p.startDate && (p.endDate === null || date <= p.endDate)) ?? null
	);
}

export function sortedPhases(phases: readonly Phase[]): Phase[] {
	return [...phases].sort((a, b) => b.startDate.localeCompare(a.startDate));
}

export function phaseRows(log: readonly BodyDay[], phase: Phase): BodyDay[] {
	return log
		.filter(
			(d) =>
				hasData(d) &&
				d.date >= phase.startDate &&
				(phase.endDate === null || d.date <= phase.endDate)
		)
		.sort((a, b) => a.date.localeCompare(b.date));
}

export function rowsBeforePhases(log: readonly BodyDay[], phases: readonly Phase[]): BodyDay[] {
	const first = phases.map((p) => p.startDate).sort()[0];
	return log
		.filter((d) => hasData(d) && (first === undefined || d.date < first))
		.sort((a, b) => a.date.localeCompare(b.date));
}

export function phaseLength(phase: Phase, today: string): number {
	return dayCount(phase.startDate, phase.endDate ?? today);
}

export function lengthOf(days: number): { unit: 'days' | 'months'; count: number } {
	if (days <= 30) return { unit: 'days', count: days };
	return { unit: 'months', count: Math.max(1, Math.round(days / 30.4)) };
}

export interface MeasurementChange {
	id: MeasurementId;
	firstMm: number;
	lastMm: number;
	changeMm: number;
}

export interface Summary {
	loggedDays: number;
	kcalDays: number;
	weighedDays: number;
	avgKcal: number | null;
	startWeightG: number | null;
	endWeightG: number | null;
	weightChangeG: number | null;
	changes: MeasurementChange[];
}

function mean(values: number[]): number | null {
	return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

export function summarize(rows: readonly BodyDay[]): Summary {
	const sorted = rows.filter(hasData).sort((a, b) => a.date.localeCompare(b.date));
	const kcals = sorted.flatMap((d) => (d.kcal === null ? [] : [d.kcal]));
	const weights = sorted.flatMap((d) => (d.weightG === null ? [] : [d.weightG]));
	const changes: MeasurementChange[] = [];
	for (const m of MEASUREMENTS) {
		const values = sorted.flatMap((d) => (d[m.key] === null ? [] : [d[m.key] as number]));
		if (values.length < 2) continue;
		const firstMm = values[0];
		const lastMm = values[values.length - 1];
		changes.push({ id: m.id, firstMm, lastMm, changeMm: lastMm - firstMm });
	}
	const avg = mean(kcals);
	return {
		loggedDays: sorted.length,
		kcalDays: kcals.length,
		weighedDays: weights.length,
		avgKcal: avg === null ? null : Math.round(avg),
		startWeightG: weights.length ? weights[0] : null,
		endWeightG: weights.length ? weights[weights.length - 1] : null,
		weightChangeG: weights.length ? weights[weights.length - 1] - weights[0] : null,
		changes
	};
}

export interface Verdict {
	calories: 'on' | 'under' | 'over' | null;
	caloriePct: number;
	weight: 'steady' | 'down' | 'up' | null;
	weightKg: number;
}

export function verdict(summary: Summary, target: number | null): Verdict | null {
	if (target === null || target <= 0 || summary.loggedDays < VERDICT_MIN_DAYS) return null;
	let calories: Verdict['calories'] = null;
	let caloriePct = 0;
	if (summary.avgKcal !== null) {
		const gap = summary.avgKcal - target;
		caloriePct = Math.round((Math.abs(gap) / target) * 100);
		if (Math.abs(gap) * 100 <= KCAL_TOLERANCE_PCT * target) calories = 'on';
		else calories = gap < 0 ? 'under' : 'over';
	}
	let weight: Verdict['weight'] = null;
	let weightKg = 0;
	if (summary.weighedDays >= 2 && summary.weightChangeG !== null) {
		const change = summary.weightChangeG;
		weightKg = Math.round(Math.abs(change) / 100) / 10;
		if (Math.abs(change) <= WEIGHT_TOLERANCE_G) weight = 'steady';
		else weight = change < 0 ? 'down' : 'up';
	}
	if (calories === null && weight === null) return null;
	return { calories, caloriePct, weight, weightKg };
}

export interface WeekGroup {
	weekStart: string;
	loggedDays: number;
	avgKcal: number | null;
	avgWeightG: number | null;
	days: BodyDay[];
}

export function weeklyGroups(rows: readonly BodyDay[]): WeekGroup[] {
	const byWeek = new Map<string, BodyDay[]>();
	for (const day of rows.filter(hasData).sort((a, b) => a.date.localeCompare(b.date))) {
		const key = weekStart(parseDay(day.date));
		byWeek.set(key, [...(byWeek.get(key) ?? []), day]);
	}
	return [...byWeek.entries()].map(([week, days]) => {
		const kcal = mean(days.flatMap((d) => (d.kcal === null ? [] : [d.kcal])));
		const weight = mean(days.flatMap((d) => (d.weightG === null ? [] : [d.weightG])));
		return {
			weekStart: week,
			loggedDays: days.length,
			avgKcal: kcal === null ? null : Math.round(kcal),
			avgWeightG: weight === null ? null : Math.round(weight),
			days
		};
	});
}

export interface TrendPoint {
	date: string;
	valueG: number;
}

export function smoothWeight(rows: readonly BodyDay[], windowDays = 7): TrendPoint[] {
	const weighed = rows
		.flatMap((d) =>
			d.weightG === null ? [] : [{ n: dayNumber(d.date), date: d.date, g: d.weightG }]
		)
		.sort((a, b) => a.n - b.n);
	return weighed.map((point) => {
		const inside = weighed.filter((w) => w.n <= point.n && w.n > point.n - windowDays);
		return {
			date: point.date,
			valueG: Math.round(inside.reduce((a, w) => a + w.g, 0) / inside.length)
		};
	});
}

export interface TrendShape {
	line: string;
	dots: { x: number; y: number }[];
}

export function trendShape(
	points: readonly TrendPoint[],
	width: number,
	height: number,
	pad: number
): TrendShape {
	if (points.length === 0) return { line: '', dots: [] };
	const first = dayNumber(points[0].date);
	const span = dayNumber(points[points.length - 1].date) - first;
	const values = points.map((p) => p.valueG);
	const mid = (Math.min(...values) + Math.max(...values)) / 2;
	const half = Math.max((Math.max(...values) - Math.min(...values)) / 2, MIN_TREND_SPAN_G / 2);
	const lo = mid - half;
	const hi = mid + half;
	const x = (p: TrendPoint) =>
		span === 0 ? width / 2 : pad + ((dayNumber(p.date) - first) / span) * (width - 2 * pad);
	const y = (p: TrendPoint) => pad + (1 - (p.valueG - lo) / (hi - lo)) * (height - 2 * pad);
	const dots = points.map((p) => ({ x: round(x(p)), y: round(y(p)) }));
	if (dots.length < 2) return { line: '', dots };
	let line = `M${dots[0].x} ${dots[0].y}`;
	for (let i = 0; i < dots.length - 1; i++) {
		const p0 = dots[i - 1] ?? dots[i];
		const p1 = dots[i];
		const p2 = dots[i + 1];
		const p3 = dots[i + 2] ?? p2;
		const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
		const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
		const clamp = (v: number) => Math.min(height - pad, Math.max(pad, v));
		line += `C${round(c1.x)} ${round(clamp(c1.y))} ${round(c2.x)} ${round(clamp(c2.y))} ${p2.x} ${p2.y}`;
	}
	return { line, dots };
}

function round(v: number): number {
	return Math.round(v * 10) / 10;
}

export function lastMeasuredDate(log: readonly BodyDay[]): string | null {
	const days = log.filter((d) => MEASUREMENTS.some((m) => d[m.key] !== null)).map((d) => d.date);
	return days.length ? days.sort().at(-1)! : null;
}

export function latestValue(
	log: readonly BodyDay[],
	key: 'weightG' | 'kcal' | MeasurementKey,
	upTo: string
): number | null {
	let best: BodyDay | null = null;
	for (const d of log) {
		if (d[key] === null || d.date > upTo) continue;
		if (!best || d.date > best.date) best = d;
	}
	return best ? best[key] : null;
}
