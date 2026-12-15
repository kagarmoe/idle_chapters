import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
	...base,
	testMatch: ['**/screenshots/capture.ts'],
	reporter: [['list']],
	timeout: 120_000,
	projects: [
		{ name: 'tablet', use: { ...devices['iPad (gen 7) landscape'], browserName: 'chromium' } },
		{ name: 'phone', use: { ...devices['iPhone 13'], browserName: 'chromium' } }
	]
});
