import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			dynamicCompileOptions: ({ filename }) => (filename.includes('node_modules') ? undefined : { runes: true }),
			adapter: adapter()
		})
	],
	server: {
		proxy: {
			'/v1': 'http://localhost:8000',
			'/health': 'http://localhost:8000'
		}
	}
});
