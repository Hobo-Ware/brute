import { chromium } from '@playwright/test';
import { readFileSync, statSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';

const svg = readFileSync('static/icons/icon.svg', 'utf8');
const sizes: [string, number][] = [
	['static/icons/icon-192.png', 192],
	['static/icons/icon-512.png', 512],
	['static/icons/apple-touch-icon.png', 180]
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [out, size] of sizes) {
	await page.setViewportSize({ width: size, height: size });
	await page.setContent(
		`<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`
	);
	const raw = `${out}.raw.png`;
	await page.screenshot({ path: raw });
	execFileSync('pngquant', ['--force', '--speed', '1', '--strip', '64', '--output', out, raw]);
	execFileSync('oxipng', ['-o', '6', '--strip', 'safe', out]);
	const psnr = spawnSync('magick', [
		'compare',
		'-metric',
		'PSNR',
		raw,
		out,
		'null:'
	]).stderr.toString();
	console.log(out, statSync(raw).size, '->', statSync(out).size, 'bytes, PSNR', psnr);
	execFileSync('rm', [raw]);
}
await browser.close();
