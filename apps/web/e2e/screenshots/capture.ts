import { test } from '@playwright/test';

const only = process.env.SHOTS?.split(',').map((s) => s.trim()).filter(Boolean);

const surfaces: [string, string][] = [
	['home', '/'],
	['projects', '/projects'],
	['writing', '/writing'],
	['data', '/data'],
	['thinking', '/thinking'],
	['play', '/play'],
	['idle-chapters-splash', '/play/idle-chapters']
];

for (const [name, path] of surfaces) {
	if (only && !only.includes(name)) continue;
	test(`capture ${name}`, async ({ page }, testInfo) => {
		await page.goto(path);
		await page.waitForLoadState('networkidle').catch(() => {});
		await page.waitForTimeout(500);
		await page.screenshot({
			path: `../../pr-screenshots/idle-chapters-${name}-${testInfo.project.name}.png`,
			fullPage: true
		});
	});
}
