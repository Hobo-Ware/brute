import { afterEach, describe, expect, it } from 'vitest';
import { LIBRARY } from '../model/library.ts';
import { PRIORITY_BADGE } from '../engine/progression.ts';
import { en } from './en.ts';
import { RU_EXERCISES } from './exercises.ru.ts';
import {
	badgeText,
	detectLanguage,
	exerciseName,
	formatKg,
	ratingLabel,
	ratingMeaning,
	setLanguage,
	t
} from './index.svelte.ts';
import { ru } from './ru.ts';

afterEach(() => setLanguage('en'));

function placeholders(message: unknown): string[] {
	const texts = typeof message === 'string' ? [message] : Object.values(message as object);
	const found = new Set<string>();
	for (const text of texts) for (const m of String(text).matchAll(/\{(\w+)\}/g)) found.add(m[1]);
	return [...found].sort();
}

describe('language choice', () => {
	it('follows the first English or Russian entry of the device list', () => {
		expect(detectLanguage(['ru-RU', 'en-US'])).toBe('ru');
		expect(detectLanguage(['ru'])).toBe('ru');
		expect(detectLanguage(['en-GB', 'ru'])).toBe('en');
		expect(detectLanguage(['de-DE', 'ru-RU'])).toBe('ru');
		expect(detectLanguage(['de-DE', 'fr'])).toBe('en');
		expect(detectLanguage([])).toBe('en');
	});
});

describe('dictionaries', () => {
	it('give Russian the same keys and placeholders as English', () => {
		expect(Object.keys(ru).sort()).toEqual(Object.keys(en).sort());
		for (const key of Object.keys(en) as (keyof typeof en)[]) {
			expect(placeholders(ru[key]), key).toEqual(placeholders(en[key]));
		}
	});

	it('pick Russian plural forms', () => {
		setLanguage('ru');
		const forms = [1, 2, 5, 11, 21, 22, 25].map((count) => t('routines.exercises', { count }));
		expect(forms).toEqual([
			'1 упражнение',
			'2 упражнения',
			'5 упражнений',
			'11 упражнений',
			'21 упражнение',
			'22 упражнения',
			'25 упражнений'
		]);
	});

	it('pick English plural forms', () => {
		expect(t('routines.exercises', { count: 1 })).toBe('1 exercise');
		expect(t('routines.exercises', { count: 3 })).toBe('3 exercises');
	});
});

describe('exercise names', () => {
	it('name every built-in exercise in Russian, once', () => {
		expect(Object.keys(RU_EXERCISES).sort()).toEqual(LIBRARY.map((e) => e.id).sort());
		expect(new Set(Object.values(RU_EXERCISES)).size).toBe(LIBRARY.length);
	});

	it('translates the display name only, never a custom exercise', () => {
		const bench = LIBRARY.find((e) => e.id === 'bench-press')!;
		const custom = { ...bench, id: 'custom-1', name: 'Bench Press', custom: true };
		expect(exerciseName(bench)).toBe('Bench Press');
		setLanguage('ru');
		expect(exerciseName(bench)).toBe('Жим лёжа');
		expect(exerciseName(custom)).toBe('Bench Press');
		expect(bench.name).toBe('Bench Press');
	});
});

describe('ratings', () => {
	it('keeps the chosen sounds and translates only Good and the meanings', () => {
		setLanguage('ru');
		expect([1, 2, 3, 4, 5].map((r) => ratingLabel(r as 1))).toEqual([
			'PRRR',
			'Prr',
			'Норм',
			'Grr',
			'GRRR'
		]);
		expect(ratingMeaning(3)).toBe('в запасе 1-2 повтора');
	});
});

describe('engine messages shown in Russian', () => {
	const cases: [string, string][] = [
		['✨ +2.5 kg from last time', '✨ +2,5 кг к прошлому разу'],
		['✨ Aim for 9 reps', '✨ Цель: 9 повторений'],
		['✨ Aim for 11 reps', '✨ Цель: 11 повторений'],
		['🎯 Bring left up to 8 reps', '🎯 Подтяни левую до 8 повторений'],
		['🎯 Bring right up to 1 reps', '🎯 Подтяни правую до 1 повторения'],
		['🎯 Finish set 2', '🎯 Закончи подход 2'],
		['🎯 Beat 6 reps on set 3', '🎯 Побей 6 повт. в подходе 3'],
		['🎯 Beat 12', '🎯 Побей 12'],
		['🎯 Beat 40s', '🎯 Побей 40 с'],
		[PRIORITY_BADGE, '★ Сначала повторения и техника, потом вес']
	];

	it.each(cases)('%s', (english, russian) => {
		expect(badgeText(english)).toBe(english);
		setLanguage('ru');
		expect(badgeText(english)).toBe(russian);
	});

	it('leaves an unknown message as it is', () => {
		setLanguage('ru');
		expect(badgeText('something new')).toBe('something new');
	});
});

describe('numbers', () => {
	it('uses the active decimal mark', () => {
		expect(formatKg(82500)).toBe('82.5');
		setLanguage('ru');
		expect(formatKg(82500)).toBe('82,5');
		expect(formatKg(100000)).toBe('100');
	});
});
