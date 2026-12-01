import { expect, type Page } from '@playwright/test';
import { open } from './helpers.ts';

type SideMode = 'both' | 'each_leg' | 'each_arm';

interface TargetSpec {
	id: string;
	sets: number;
	kg?: number;
	reps?: [number, number];
	minutes?: number;
	side?: SideMode;
	load?: 'total' | 'two_dumbbells';
}

function target(t: TargetSpec) {
	return {
		exerciseId: t.id,
		sets: Array.from({ length: t.sets }, () => ({ weightG: t.kg ? t.kg * 1000 : null })),
		repMin: t.reps?.[0] ?? null,
		repMax: t.reps?.[1] ?? null,
		minutes: t.minutes ?? null,
		sideMode: t.side ?? 'both',
		load: t.load ?? 'total',
		weightEditedAt: null
	};
}

let counter = 0;

function card(
	t: TargetSpec | null,
	extra: Partial<{
		alternative: TargetSpec;
		openSlot: { muscle: string; label: string };
		optional: boolean;
		restBetweenSec: number;
		restAfterSec: number;
	}> = {}
) {
	counter += 1;
	return {
		id: `card-${counter}`,
		target: t ? target(t) : null,
		openSlot: extra.openSlot ?? null,
		alternative: extra.alternative ? target(extra.alternative) : null,
		restBetweenSec: extra.restBetweenSec ?? 60,
		restAfterSec: extra.restAfterSec ?? 90,
		priority: false,
		optional: extra.optional ?? false,
		straps: 'unset',
		belt: false,
		band: false,
		leadSide: 'left',
		note: ''
	};
}

export function demoBackup() {
	counter = 0;
	return {
		app: 'brute',
		version: 1,
		exportedAt: '2026-03-01T10:00:00.000Z',
		goalBanner: 'Demo focus: clean reps',
		exercises: [],
		schedule: { usual: {}, overrides: {} },
		sessions: [],
		routines: [
			{
				id: 'routine-demo',
				name: 'Demo Day',
				color: '#5FD3A8',
				blocks: [
					{
						id: 'block-ss',
						cards: [
							card({ id: 'bench-press', sets: 2, kg: 40, reps: [8, 10] }),
							card({ id: 'barbell-row', sets: 2, kg: 40, reps: [8, 10] }, { restAfterSec: 90 })
						]
					},
					{
						id: 'block-split',
						cards: [
							card(
								{
									id: 'bulgarian-split-squat',
									sets: 2,
									kg: 10,
									reps: [8, 12],
									side: 'each_leg',
									load: 'two_dumbbells'
								},
								{ restBetweenSec: 60 }
							)
						]
					},
					{
						id: 'block-swap',
						cards: [
							card(
								{ id: 'back-squat', sets: 2, kg: 60, reps: [5, 8] },
								{ alternative: { id: 'front-squat', sets: 2, kg: 40, reps: [5, 8] } }
							)
						]
					},
					{ id: 'block-hold', cards: [card({ id: 'plank', sets: 1 })] },
					{
						id: 'block-slot',
						cards: [card(null, { openSlot: { muscle: 'arms', label: 'Arms' }, optional: true })]
					},
					{ id: 'block-cardio', cards: [card({ id: 'treadmill', sets: 1, minutes: 10 })] }
				]
			},
			{
				id: 'routine-short',
				name: 'Quick Pull',
				color: '#B79CFF',
				blocks: [
					{
						id: 'block-q1',
						cards: [card({ id: 'lat-pulldown', sets: 2, kg: 30, reps: [8, 10] })]
					}
				]
			}
		]
	};
}

export async function importBackup(page: Page, backup: unknown): Promise<void> {
	await open(page, '/');
	await page.getByRole('button', { name: 'Menu' }).click();
	await page.getByLabel('Backup file').setInputFiles({
		name: 'demo-backup.json',
		mimeType: 'application/json',
		buffer: Buffer.from(JSON.stringify(backup))
	});
	await page.getByRole('button', { name: 'Merge' }).click();
	await expect(page.getByText('Merged the backup in.')).toBeVisible();
	await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Close' }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
}

export async function startRoutine(page: Page, name: string): Promise<void> {
	await page.getByRole('button', { name: 'Start a different routine' }).click();
	await page.getByRole('dialog', { name: 'Start a workout' }).getByRole('button', { name }).click();
	await expect(page).toHaveURL(/\/workout$/);
}
