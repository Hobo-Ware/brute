import { expect, type Locator, type Page } from '@playwright/test';

export const app = (path = '/'): string => (path === '/' ? '/app/' : `/app${path}`);

export async function open(page: Page, path = '/'): Promise<void> {
	await page.goto(app(path));
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
}

export async function longPressDrag(
	page: Page,
	from: Locator,
	toY: (box: { x: number; y: number; width: number; height: number }) => Promise<number> | number,
	opts: { hold?: number; dwell?: number } = {}
): Promise<void> {
	const box = await from.boundingBox();
	if (!box) throw new Error('no box');
	const x = box.x + box.width * 0.3;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.waitForTimeout(opts.hold ?? 320);
	const target = await toY(box);
	const steps = 12;
	for (let i = 1; i <= steps; i++) {
		await page.mouse.move(x, y + ((target - y) * i) / steps);
		await page.waitForTimeout(16);
	}
	await page.waitForTimeout(opts.dwell ?? 120);
	await page.mouse.up();
	await page.waitForTimeout(300);
}

export async function newRoutine(page: Page, name: string, exercises: string[]): Promise<void> {
	await open(page, '/routines');
	await page.getByRole('button', { name: '+ New routine' }).click();
	await expect(page).toHaveURL(/\/routine\?id=/);
	const input = page.getByLabel('Routine name');
	await input.fill(name);
	await input.blur();
	await page.getByRole('button', { name: '+ Add exercise' }).click();
	const sheet = page.getByRole('dialog', { name: 'Add exercises' });
	for (const ex of exercises) {
		await sheet.getByLabel('Search exercises').fill(ex);
		await sheet
			.getByRole('button', { name: new RegExp(`^\\d* ?${escape(ex)}`) })
			.first()
			.click();
	}
	await sheet.getByRole('button', { name: `Add ${exercises.length} exercise` }).click();
	await expect(sheet).toBeHidden();
}

function escape(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function cardNames(page: Page): Promise<string[]> {
	return page.locator('[data-unit="card"] .name').allInnerTexts();
}

export async function sheetsClosed(page: Page): Promise<void> {
	await expect(page.locator('dialog[open]')).toHaveCount(0);
}
