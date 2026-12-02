import { lengthOf, type Verdict } from '../body/phases.ts';
import { dayMonth, dayMonthYear } from '../i18n/dates.ts';
import { formatNumber, t } from '../i18n/index.svelte.ts';
import type { Phase, PhaseKind } from '../model/types.ts';

const ONE_DECIMAL = { minimumFractionDigits: 1, maximumFractionDigits: 1 } as const;

export const phaseName = (kind: PhaseKind) => t(`phase.${kind}`);

export const kgNumber = (grams: number) => formatNumber(grams / 1000, ONE_DECIMAL);
export const kgText = (grams: number | null) =>
	grams === null ? '-' : t('fmt.kg', { n: kgNumber(grams) });
export const cmNumber = (mm: number) => formatNumber(mm / 10, ONE_DECIMAL);
export const kcalText = (kcal: number | null) =>
	kcal === null ? '-' : t('fmt.kcal', { n: formatNumber(kcal) });

function signed(value: number, text: string): string {
	return value === 0 ? text : `${value < 0 ? '-' : '+'}${text}`;
}

export const signedKg = (grams: number) =>
	t('fmt.kg', { n: signed(grams, kgNumber(Math.abs(grams))) });
export const signedCm = (mm: number) => t('fmt.cm', { n: signed(mm, cmNumber(Math.abs(mm))) });

export function lengthText(days: number): string {
	const { unit, count } = lengthOf(days);
	return t(unit === 'days' ? 'me.len.days' : 'me.len.months', { count });
}

export function dateText(day: string, today: string): string {
	return day.slice(0, 4) === today.slice(0, 4) ? dayMonth(day) : dayMonthYear(day);
}

export function rangeText(phase: Pick<Phase, 'startDate' | 'endDate'>, today: string): string {
	const end = phase.endDate === null ? t('me.now') : dateText(phase.endDate, today);
	return `${dateText(phase.startDate, today)} - ${end}`;
}

export function verdictText(v: Verdict): string {
	const parts: string[] = [];
	if (v.calories === 'on') parts.push(t('verdict.on'));
	else if (v.calories) parts.push(t(`verdict.${v.calories}`, { pct: v.caloriePct }));
	if (v.weight === 'steady') parts.push(t('verdict.steady'));
	else if (v.weight)
		parts.push(t(`verdict.${v.weight}`, { kg: formatNumber(v.weightKg, ONE_DECIMAL) }));
	return parts.join(' ');
}
