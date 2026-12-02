import { expect, type Page } from '@playwright/test';
import { open } from './helpers.ts';
import { check } from './layout.ts';

export interface MeText {
	changePhase: string;
	addMeasurements: string;
	closeButton: string;
	cutCard: RegExp;
}

export async function meScreens(page: Page, width: number, text: MeText, prefix = '') {
	const shot = (name: string) => check(page, name, width, true, prefix);

	await open(page, '/me');
	await shot('me');

	await page.getByRole('button', { name: text.changePhase }).click();
	await shot('me-phases');
	await page
		.getByRole('dialog')
		.getByRole('button', { name: text.closeButton, exact: true })
		.click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);

	await page.getByRole('button', { name: text.addMeasurements }).click();
	await shot('me-measure');

	await page.getByRole('button', { name: text.cutCard }).click();
	const dialog = page.getByRole('dialog');
	await dialog.locator('button[aria-expanded]').first().click();
	await shot('me-phase-open');
	await dialog.getByRole('button', { name: text.closeButton, exact: true }).click();
	await expect(page.locator('dialog[open]')).toHaveCount(0);
}
