import type { Equipment, Exercise, Mode, Muscle, Rating, SideMode } from '../model/types.ts';
import { en, type Key, type Message } from './en.ts';
import { RU_EXERCISES } from './exercises.ru.ts';
import { ru } from './ru.ts';

export type { Key };
export type Lang = 'en' | 'ru';
type Params = Record<string, string | number>;

const DICTS: Record<Lang, Record<Key, Message>> = { en, ru };

export function detectLanguage(languages: readonly string[]): Lang {
	for (const tag of languages) {
		const base = tag.toLowerCase().split('-')[0];
		if (base === 'ru') return 'ru';
		if (base === 'en') return 'en';
	}
	return 'en';
}

function deviceLanguages(): readonly string[] {
	if (typeof navigator === 'undefined') return [];
	return navigator.languages?.length ? navigator.languages : [navigator.language ?? ''];
}

export const language = $state<{ current: Lang }>({ current: detectLanguage(deviceLanguages()) });

export function setLanguage(lang: Lang): void {
	language.current = lang;
}

export function locale(): string {
	return language.current;
}

export function t(key: Key, params: Params = {}): string {
	const message = DICTS[language.current][key];
	let text: string;
	if (typeof message === 'string') text = message;
	else {
		const category = new Intl.PluralRules(language.current).select(Number(params.count ?? 0));
		text = message[category as keyof typeof message] ?? message.other;
	}
	return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
		name in params ? String(params[name]) : whole
	);
}

export function cap(text: string): string {
	return text.charAt(0).toLocaleUpperCase(locale()) + text.slice(1);
}

export function formatNumber(value: number, options: Intl.NumberFormatOptions = {}): string {
	return new Intl.NumberFormat(locale(), options).format(value);
}

export function exerciseName(exercise: Pick<Exercise, 'id' | 'name' | 'custom'>): string;
export function exerciseName(
	exercise: Pick<Exercise, 'id' | 'name' | 'custom'> | undefined
): string | undefined;
export function exerciseName(
	exercise: Pick<Exercise, 'id' | 'name' | 'custom'> | undefined
): string | undefined {
	if (!exercise) return undefined;
	if (exercise.custom || language.current === 'en') return exercise.name;
	return RU_EXERCISES[exercise.id] ?? exercise.name;
}

export const muscleLabel = (id: Muscle) => t(`muscle.${id}`);
export const equipmentLabel = (id: Equipment) => t(`equipment.${id}`);
export const modeLabel = (id: Mode) => t(`mode.${id}`);
export const sideLabel = (id: SideMode) => t(`side.${id}`);
export const ratingLabel = (value: Rating) => t(`rating.${value}`);
export const ratingMeaning = (value: Rating) => t(`rating.${value}.meaning`);

export function groupLabel(id: 'free' | 'machine' | 'bodyweight'): string {
	return t(`group.${id}`);
}

export function colorName(id: string): string {
	return t(`color.${id}` as Key);
}

export function formatKg(grams: number): string {
	return formatNumber(grams / 1000, { maximumFractionDigits: 2, useGrouping: false });
}

const BADGES: [RegExp, (m: RegExpMatchArray) => string][] = [
	[
		/^✨ \+([\d.]+) kg from last time$/,
		(m) => t('badge.plusKg', { kg: formatNumber(Number(m[1])) })
	],
	[/^✨ Aim for (\d+) reps$/, (m) => t('badge.aim', { count: Number(m[1]) })],
	[
		/^🎯 Bring (left|right) up to (\d+) reps$/,
		(m) =>
			t('badge.bring', {
				side: t(m[1] === 'left' ? 'badge.left' : 'badge.right'),
				count: Number(m[2])
			})
	],
	[/^🎯 Finish set (\d+)$/, (m) => t('badge.finishSet', { n: m[1] })],
	[/^🎯 Beat (\d+) reps on set (\d+)$/, (m) => t('badge.beatOnSet', { n: m[1], set: m[2] })],
	[/^🎯 Beat (\d+)s$/, (m) => t('badge.beatSeconds', { n: m[1] })],
	[/^🎯 Beat (\d+)$/, (m) => t('badge.beat', { n: m[1] })],
	[/^★ Reps and clean form before weight$/, () => t('badge.priority')]
];

export function badgeText(badge: string): string {
	if (language.current === 'en') return badge;
	for (const [pattern, render] of BADGES) {
		const match = badge.match(pattern);
		if (match) return render(match);
	}
	return badge;
}
