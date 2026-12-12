import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: 'e2e',
	webServer: {
		command: 'npm run build && npm run preview -- --port 4173',
		port: 4173,
		env: { VITE_API_URL: 'https://elsewhere.invalid' },
		reuseExistingServer: !process.env.CI
	},
	use: { baseURL: 'http://localhost:4173', channel: process.env.PW_CHANNEL }
});
