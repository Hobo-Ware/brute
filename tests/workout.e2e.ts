import { expect, test, type Page } from '@playwright/test';
import { demoBackup, importBackup, startRoutine } from './fixtures.ts';
import { open } from './helpers.ts';

const card = (page: Page, name: string) =>
	page.locator('article.wcard').filter({ has: page.getByRole('heading', { name, exact: true }) });

const strip = (page: Page, name: string) => page.getByRole('button', { name: `Reopen ${name}` });
const rest = (page: Page) => page.getByRole('timer', { name: 'Rest timer' });

async function tapSet(page: Page, name: string, index: number) {
	await card(page, name)
		.getByRole('button', { name: new RegExp(`^Set ${index}:`) })
		.click();
}

async function stamp(page: Page, name: string) {
	await card(page, name).getByRole('button', { name: 'DONE!' }).click();
	await expect(strip(page, name)).toBeVisible();
}

async function skipRest(page: Page) {
	if (await rest(page).isVisible()) await rest(page).getByRole('button', { name: 'Skip' }).click();
	await expect(rest(page)).toHaveCount(0);
}

test('run a full workout with a superset, split sets, a swap, a hold, an open slot and cardio', async ({
	page
}) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

	await importBackup(page, demoBackup());
	await startRoutine(page, 'Demo Day');

	await tapSet(page, 'Bench Press', 1);
	await expect(rest(page)).toHaveCount(0);
	await tapSet(page, 'Barbell Row', 1);
	await expect(rest(page)).toBeVisible();
	await expect(rest(page).getByTestId('rest-left')).toHaveText(/1:(2|3)\d/);

	await rest(page).getByRole('button', { name: '+15s' }).click();
	await expect(rest(page).getByTestId('rest-left')).toHaveText(/1:(4|3)\d/);

	await tapSet(page, 'Bench Press', 2);
	await expect(rest(page)).toHaveCount(0);
	await tapSet(page, 'Barbell Row', 2);
	await expect(rest(page)).toBeVisible();

	const benchSlider = card(page, 'Bench Press').getByRole('slider', { name: 'How hard was it' });
	await benchSlider.focus();
	await page.keyboard.press('ArrowRight');
	await expect(benchSlider).toHaveAttribute('aria-valuetext', /^Grr/);
	await page.keyboard.press('Enter');
	await expect(strip(page, 'Bench Press')).toContainText('2 × 40 kg × 8');
	await expect(strip(page, 'Bench Press')).toContainText('Grr');
	await expect(rest(page)).toBeVisible();

	await stamp(page, 'Barbell Row');
	await expect(strip(page, 'Barbell Row')).not.toContainText('Grr');

	await skipRest(page);
	const split = card(page, 'Bulgarian Split Squat');
	await split.getByRole('button', { name: /^Set 1 left/ }).click();
	await expect(split.getByText(/Switch sides/)).toBeVisible();
	await expect(rest(page)).toHaveCount(0);
	await split.getByRole('button', { name: /^Set 1 right/ }).click();
	await expect(rest(page)).toBeVisible();
	await split.getByRole('button', { name: /^Set 2 left/ }).click();
	await expect(rest(page)).toHaveCount(0);
	await split.getByRole('button', { name: /^Set 2 right/ }).click();

	const splitSlider = split.getByRole('slider');
	const box = (await splitSlider.boundingBox())!;
	await page.mouse.move(box.x + box.width * 0.3, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.7, box.y + box.height / 2, { steps: 4 });
	await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2, { steps: 4 });
	await page.mouse.up();
	await expect(strip(page, 'Bulgarian Split Squat')).toContainText('GRRR');
	await expect(strip(page, 'Bulgarian Split Squat')).toContainText('10 kg × 8/8');

	await card(page, 'Back Squat').getByRole('button', { name: 'Card menu for Back Squat' }).click();
	await page.getByRole('button', { name: 'Swap for Front Squat' }).click();
	await expect(card(page, 'Front Squat')).toBeVisible();
	await tapSet(page, 'Front Squat', 1);
	await tapSet(page, 'Front Squat', 2);
	await stamp(page, 'Front Squat');

	await strip(page, 'Front Squat').click();
	await expect(card(page, 'Front Squat').getByRole('button', { name: 'DONE!' })).toBeVisible();
	await stamp(page, 'Front Squat');

	await page.getByRole('button', { name: 'Card menu for Front Squat' }).click();
	await page.getByRole('button', { name: 'Do the other one too' }).click();
	await expect(card(page, 'Back Squat')).toBeVisible();
	await tapSet(page, 'Back Squat', 1);
	await tapSet(page, 'Back Squat', 2);
	await stamp(page, 'Back Squat');

	await skipRest(page);
	await card(page, 'Plank').getByRole('button', { name: 'Start hold 1' }).click();
	await page.waitForTimeout(1100);
	await card(page, 'Plank').getByRole('button', { name: 'Stop hold 1' }).click();
	await expect(card(page, 'Plank').getByRole('button', { name: /^Set 1: 1s/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await stamp(page, 'Plank');

	await page.getByRole('button', { name: 'Pick Arms' }).click();
	const lib = page.getByRole('dialog', { name: 'Arms' });
	await lib.getByRole('button', { name: /Hammer Curl/ }).click();
	await expect(card(page, 'Hammer Curl')).toBeVisible();
	await tapSet(page, 'Hammer Curl', 1);
	await tapSet(page, 'Hammer Curl', 2);
	await tapSet(page, 'Hammer Curl', 3);
	await stamp(page, 'Hammer Curl');

	await skipRest(page);
	await tapSet(page, 'Treadmill', 1);
	await expect(card(page, 'Treadmill').getByRole('slider')).toHaveCount(0);
	await expect(rest(page)).toHaveCount(0);
	await card(page, 'Treadmill').getByRole('button', { name: 'DONE!' }).click();

	await expect(page).toHaveURL(/\/summary\?id=/);
	await expect(page.getByRole('heading', { name: 'Demo Day' })).toBeVisible();
	await expect(page.locator('dd').nth(1)).toHaveText('15');
	await expect(page.locator('dd').nth(2)).toHaveText('2,920 kg');
	expect(errors).toEqual([]);
});

test('a reload mid-workout keeps logged sets and the timer end time', async ({ page }) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	await tapSet(page, 'Lat Pulldown', 1);
	await expect(rest(page)).toBeVisible();
	const before = await page.evaluate(async () => {
		const req = indexedDB.open('brute');
		const db: IDBDatabase = await new Promise((r) => (req.onsuccess = () => r(req.result)));
		const all: { restEndsAt: string | null }[] = await new Promise((r) => {
			const q = db.transaction('sessions').objectStore('sessions').getAll();
			q.onsuccess = () => r(q.result as { restEndsAt: string | null }[]);
		});
		db.close();
		return all[0]?.restEndsAt;
	});
	expect(before).toBeTruthy();

	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	await expect(page).toHaveURL(/\/workout$/);
	await expect(card(page, 'Lat Pulldown').getByRole('button', { name: /^Set 1:/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await expect(rest(page)).toBeVisible();
	const left = await rest(page).getByTestId('rest-left').innerText();
	const [m, s] = left.split(':').map(Number);
	const remaining = Date.parse(before!) - Date.now();
	expect(Math.abs(m * 60 + s - remaining / 1000)).toBeLessThan(3);
});

test('reorder cards mid-workout without losing sets or the timer', async ({ page }) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Demo Day');
	await tapSet(page, 'Bench Press', 1);
	await tapSet(page, 'Barbell Row', 1);
	await expect(rest(page)).toBeVisible();

	await card(page, 'Treadmill').getByRole('button', { name: 'Card menu for Treadmill' }).click();
	for (let i = 0; i < 5; i++) {
		await page.getByRole('button', { name: 'Move up' }).click();
		if (i < 4)
			await card(page, 'Treadmill')
				.getByRole('button', { name: 'Card menu for Treadmill' })
				.click();
	}
	const titles = await page.locator('article.wcard h2').allInnerTexts();
	expect(titles[0]).toBe('Treadmill');

	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await card(page, 'Back Squat').evaluate((el) => el.scrollIntoView({ block: 'center' }));
	await page.waitForTimeout(400);
	const plank = card(page, 'Plank').locator('header');
	const target = card(page, 'Back Squat').locator('header');
	const from = (await plank.boundingBox())!;
	const to = (await target.boundingBox())!;
	await page.mouse.move(from.x + 60, from.y + 10);
	await page.mouse.down();
	await page.waitForTimeout(320);
	for (let i = 1; i <= 14; i++) {
		await page.mouse.move(from.x + 60, from.y + 10 + ((to.y - 30 - from.y) * i) / 14);
		await page.waitForTimeout(16);
	}
	await page.mouse.up();
	await page.waitForTimeout(400);

	const after = await page.locator('article.wcard h2').allInnerTexts();
	expect(after.indexOf('Plank')).toBe(after.indexOf('Back Squat') - 1);
	await expect(rest(page)).toBeVisible();
	await expect(card(page, 'Bench Press').getByRole('button', { name: /^Set 1:/ })).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	await page.getByRole('button', { name: 'Finish workout' }).click();
	await page.getByRole('button', { name: 'Finish and see summary' }).click();
	await expect(page).toHaveURL(/\/summary/);
	await page.getByRole('button', { name: 'Keep this order in the routine' }).click();
	await expect(page.getByRole('button', { name: 'Order saved in the routine' })).toBeDisabled();
	await open(page, '/routines');
	await page.getByRole('link', { name: /Demo Day/ }).click();
	await expect(page.getByText('Treadmill').first()).toBeVisible();
});

test('starting the same routine again shows suggested weights and messages', async ({ page }) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	const pull = card(page, 'Lat Pulldown');
	await pull.getByRole('button', { name: 'Edit set 1' }).click();
	await pull.getByRole('button', { name: 'More set 1 reps' }).click({ clickCount: 2 });
	await pull.getByRole('button', { name: 'Edit set 1' }).click();
	await pull.getByRole('button', { name: 'Edit set 2' }).click();
	await pull.getByRole('button', { name: 'More set 2 reps' }).click({ clickCount: 2 });
	await expect(pull.getByRole('button', { name: /^Set 2: 30 kg × 10/ })).toBeVisible();
	await tapSet(page, 'Lat Pulldown', 1);
	await tapSet(page, 'Lat Pulldown', 2);
	await pull.getByRole('slider').focus();
	await page.keyboard.press('ArrowLeft');
	await expect(pull.getByRole('slider')).toHaveAttribute('aria-valuetext', /^Prr,/);
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL(/\/summary/);
	await expect(page.getByText('Unlocked for next time')).toBeVisible();
	await expect(page.getByText(/✨ \+2.5 kg/)).toBeVisible();

	await open(page, '/');
	await startRoutine(page, 'Quick Pull');
	await expect(card(page, 'Lat Pulldown').getByText(/✨ \+2.5 kg from last time/)).toBeVisible();
	await expect(
		card(page, 'Lat Pulldown').getByRole('button', { name: /^Set 1: 32.5 kg × 8/ })
	).toBeVisible();
});

test('tapping a set value lets you type any number', async ({ page }) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	const pull = card(page, 'Lat Pulldown');
	await expect(pull.getByRole('button', { name: /^Set 1: 30 kg × 8/ })).toBeVisible();
	await pull.getByRole('button', { name: 'Edit set 1' }).click();
	await pull.getByRole('button', { name: /^Type set 1 weight/ }).click();
	await page.keyboard.type('41,5');
	await page.keyboard.press('Enter');
	await pull.getByRole('button', { name: /^Type set 1 reps/ }).click();
	await page.keyboard.type('13');
	await page.keyboard.press('Enter');
	await expect(pull.getByRole('button', { name: /^Set 1: 41.5 kg × 13/ })).toBeVisible();
});

function savedSessionCount(page: Page): Promise<number> {
	return page.evaluate(async () => {
		const req = indexedDB.open('brute');
		const db: IDBDatabase = await new Promise((r) => (req.onsuccess = () => r(req.result)));
		const count: number = await new Promise((r) => {
			const q = db.transaction('sessions').objectStore('sessions').count();
			q.onsuccess = () => r(q.result);
		});
		db.close();
		return count;
	});
}

test('a finished workout can be deleted from its summary', async ({ page }) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	await tapSet(page, 'Lat Pulldown', 1);
	await page.getByRole('button', { name: 'Finish workout' }).click();
	await page.getByRole('button', { name: 'Finish and see summary' }).click();
	await expect(page).toHaveURL(/\/summary/);

	await open(page, '/');
	await page.getByRole('link', { name: 'See summary' }).click();
	await page.getByRole('button', { name: 'Delete workout' }).click();
	await page.getByRole('button', { name: 'Keep it' }).click();
	await expect(page.getByRole('heading', { name: 'Quick Pull' })).toBeVisible();
	await page.getByRole('button', { name: 'Delete workout' }).click();
	await page.getByRole('button', { name: 'Delete', exact: true }).click();

	await expect(page).toHaveURL(/\/app\/$/);
	await expect(page.getByRole('link', { name: 'See summary' })).toHaveCount(0);
	await expect.poll(() => savedSessionCount(page)).toBe(0);
	await page.reload();
	await expect(page.getByRole('button', { name: 'Start a different routine' })).toBeVisible();
	await expect(page.getByRole('link', { name: 'See summary' })).toHaveCount(0);
});

test('a finished workout can be deleted from the week view', async ({ page }) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	await tapSet(page, 'Lat Pulldown', 1);
	await page.getByRole('button', { name: 'Finish workout' }).click();
	await page.getByRole('button', { name: 'Finish and see summary' }).click();
	await expect(page).toHaveURL(/\/summary/);

	await open(page, '/');
	await expect(page.getByRole('link', { name: 'See summary' })).toBeVisible();
	await page.getByRole('button', { name: 'Delete workout' }).click();
	await page.getByRole('button', { name: 'Keep it' }).click();
	await expect(page.getByRole('link', { name: 'See summary' })).toBeVisible();
	await page.getByRole('button', { name: 'Delete workout' }).click();
	await page.getByRole('button', { name: 'Delete', exact: true }).click();

	await expect(page.getByRole('link', { name: 'See summary' })).toHaveCount(0);
	await expect.poll(() => savedSessionCount(page)).toBe(0);
});

function savedWorkoutOpen(page: Page): Promise<boolean> {
	return page.evaluate(async () => {
		const req = indexedDB.open('brute');
		const db: IDBDatabase = await new Promise((r) => (req.onsuccess = () => r(req.result)));
		const row: { value?: { workoutOpen?: boolean } } | undefined = await new Promise((r) => {
			const q = db.transaction('meta').objectStore('meta').get('settings');
			q.onsuccess = () => r(q.result as { value?: { workoutOpen?: boolean } } | undefined);
		});
		db.close();
		return row?.value?.workoutOpen === true;
	});
}

test('reloading This week stays there when a workout is open in the background', async ({
	page
}) => {
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	await expect(page).toHaveURL(/\/workout$/);

	await page.getByRole('link', { name: 'Back to This week' }).click();
	await expect(page.getByRole('heading', { name: 'This week' })).toBeVisible();
	await page.reload();
	await expect(page.locator('html[data-ready="true"]')).toHaveCount(1);
	await expect(page).not.toHaveURL(/\/workout$/);
	await expect(page.locator('a.resume')).toBeVisible();

	await page.locator('a.resume').click();
	await expect(page).toHaveURL(/\/workout$/);
	await expect.poll(() => savedWorkoutOpen(page)).toBe(true);
	await open(page, '/');
	await expect(page).toHaveURL(/\/workout$/);
});

test('the rest bar floats the timer in a picture-in-picture window', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => true });
		const w = window as unknown as { pipVideo: HTMLVideoElement | null; pipCalls: number };
		w.pipVideo = null;
		w.pipCalls = 0;
		HTMLVideoElement.prototype.requestPictureInPicture = function () {
			w.pipVideo = this;
			w.pipCalls += 1;
			return Promise.resolve({} as PictureInPictureWindow);
		};
	});
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	await tapSet(page, 'Lat Pulldown', 1);
	await expect(rest(page)).toBeVisible();
	await rest(page).getByRole('button', { name: 'Float timer' }).click();
	await expect
		.poll(() => page.evaluate(() => (window as unknown as { pipCalls: number }).pipCalls))
		.toBe(1);
	const track = await page.evaluate(() => {
		const video = (window as unknown as { pipVideo: HTMLVideoElement | null }).pipVideo;
		const stream = video?.srcObject;
		return stream instanceof MediaStream ? stream.getVideoTracks()[0]?.readyState : null;
	});
	expect(track).toBe('live');
});

test('the rest bar has no float button where the phone cannot float a video', async ({ page }) => {
	await page.addInitScript(() => {
		Object.defineProperty(Document.prototype, 'pictureInPictureEnabled', { get: () => false });
	});
	await importBackup(page, demoBackup());
	await startRoutine(page, 'Quick Pull');
	await tapSet(page, 'Lat Pulldown', 1);
	await expect(rest(page).getByRole('button', { name: 'Skip' })).toBeVisible();
	await expect(rest(page).getByRole('button', { name: 'Float timer' })).toHaveCount(0);
});
