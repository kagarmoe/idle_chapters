import { expect, test } from '@playwright/test';

test('every page loads Google Tag Manager and initializes the dataLayer', async ({ page }) => {
	await page.route('https://www.googletagmanager.com/**', (route) => route.abort());
	await page.goto('/play/idle-chapters');
	await expect(page.locator('script[src="https://www.googletagmanager.com/gtm.js?id=GTM-WMQCM997"]')).toHaveCount(1);
	expect(await page.evaluate(() => Array.isArray((window as unknown as { dataLayer?: unknown[] }).dataLayer))).toBe(true);
});
