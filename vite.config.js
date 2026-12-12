import {defineConfig}from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
	plugins: [vue(), {
		// Google Analytics and New Relic load in production builds only
		name: 'no-analytics-in-dev',
		apply: 'serve',
		transformIndexHtml: html => html.replace(/<!-- analytics:[\s\S]*?<!-- \/analytics -->/, '')
	}],
	build: {
		rollupOptions: {input: ['index.html', 'ratings.html']}
	}
});
