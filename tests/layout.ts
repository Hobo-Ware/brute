import { expect, type Page } from '@playwright/test';

declare global {
	interface Window {
		__shift: number;
	}
}

export async function check(
	page: Page,
	name: string,
	width: number,
	measureShift = true,
	prefix = ''
) {
	await page.waitForTimeout(450);
	const { shift, scrollWidth, innerWidth, widest, escapes } = await page.evaluate(() => {
		let widest = '';
		let right = 0;
		const scrollers = [...document.querySelectorAll<HTMLElement>('body *')].filter((el) =>
			['auto', 'scroll'].includes(getComputedStyle(el).overflowX)
		);
		for (const el of document.querySelectorAll<HTMLElement>('body *')) {
			if (el.closest('canvas, [aria-hidden="true"]')) continue;
			if (scrollers.some((sc) => sc !== el && sc.contains(el))) continue;
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			if (rect.right > right) {
				right = rect.right;
				widest = `${el.tagName}.${el.className} ${Math.round(rect.right)}`;
			}
		}
		const escapes: string[] = [];
		for (const btn of document.querySelectorAll<HTMLElement>('button, a')) {
			const rect = btn.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			let box = btn.parentElement;
			while (
				box &&
				box !== document.body &&
				parseFloat(getComputedStyle(box).borderRightWidth) === 0
			)
				box = box.parentElement;
			if (!box || box === document.body) continue;
			if (scrollers.some((sc) => sc.contains(btn) && box.contains(sc))) continue;
			const outer = box.getBoundingClientRect();
			if (rect.right > outer.right + 0.5 || rect.left < outer.left - 0.5)
				escapes.push(
					`${btn.textContent?.trim() || btn.getAttribute('aria-label')} outside ${box.className}`
				);
		}
		return {
			escapes,
			shift: window.__shift,
			scrollWidth: Math.max(document.documentElement.scrollWidth, Math.ceil(right - 0.5)),
			innerWidth: window.innerWidth,
			widest
		};
	});
	await page.screenshot({
		path: `test-results/shots/${prefix}${width}-${name}.png`,
		fullPage: true
	});
	expect(scrollWidth, `${name} sideways overflow: ${widest}`).toBeLessThanOrEqual(innerWidth);
	expect(escapes, `${name} controls outside their box`).toEqual([]);
	if (measureShift) expect(shift, `${name} layout shift`).toBeLessThan(0.01);
}

export async function trackLayoutShift(page: Page) {
	await page.addInitScript(() => {
		window.__shift = 0;
		new PerformanceObserver((list) => {
			for (const entry of list.getEntries() as (PerformanceEntry & {
				value: number;
				hadRecentInput: boolean;
			})[]) {
				if (!entry.hadRecentInput) window.__shift += entry.value;
			}
		}).observe({ type: 'layout-shift', buffered: true });
	});
}
