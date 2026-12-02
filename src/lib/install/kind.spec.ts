import { describe, expect, it } from 'vitest';
import { installKind } from './kind.ts';

const IPHONE =
	'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP =
	'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID =
	'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

const env = { standalone: false, userAgent: ANDROID, maxTouchPoints: 5, hasPrompt: false };

describe('installKind', () => {
	it('says installed when the app runs from the home screen', () => {
		expect(installKind({ ...env, standalone: true, hasPrompt: true })).toBe('installed');
	});

	it('uses the browser prompt when one was offered', () => {
		expect(installKind({ ...env, hasPrompt: true })).toBe('prompt');
	});

	it('shows the how-to on an iPhone', () => {
		expect(installKind({ ...env, userAgent: IPHONE })).toBe('ios');
	});

	it('treats an iPad that asks for the desktop site as an iPad', () => {
		expect(installKind({ ...env, userAgent: IPAD_DESKTOP })).toBe('ios');
	});

	it('shows nothing on a Mac with no touch screen', () => {
		expect(installKind({ ...env, userAgent: IPAD_DESKTOP, maxTouchPoints: 0 })).toBe('none');
	});

	it('shows nothing when Android has not offered a prompt', () => {
		expect(installKind(env)).toBe('none');
	});
});
