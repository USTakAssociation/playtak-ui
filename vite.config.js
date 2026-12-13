import {defineConfig}from 'vite';
import vue from '@vitejs/plugin-vue';
import {VitePWA}from 'vite-plugin-pwa';

export default defineConfig({
	plugins: [vue(), {
		// Google Analytics and New Relic load in production builds only
		name: 'no-analytics-in-dev',
		apply: 'serve',
		transformIndexHtml: html => html.replace(/<!-- analytics:[\s\S]*?<!-- \/analytics -->/, '')
	}, {
		// the tests' page globals, before the app, in e2e builds only
		name: 'e2e-page-hooks',
		apply: (_config, env) => env.mode === 'e2e',
		transformIndexHtml: {
			order: 'pre',
			handler(html, {path}){
				if(path !== '/index.html'){return html;}
				const tag = '<script type="module" src="/src/main.ts">';
				if(!html.includes(tag)){throw new Error(`e2e-page-hooks: ${tag} not found in index.html`);}
				return html.replace(tag, `<script type="module" src="/tests/e2e/page-hooks.ts"></script>\n\t\t${tag}`);
			}
		}
	}, VitePWA({
		// a new version takes over on the next visit; an open game is never reloaded under the player
		registerType: 'autoUpdate',
		// the registration script waits for the page, so it never blocks the first paint
		injectRegister: 'script-defer',
		manifest: {
			id: '/',
			name: 'Play Tak',
			short_name: 'tak',
			description: 'Play online Tak games. Tak is a strategy board game created by James Ernest and Patrick Rothfuss',
			start_url: '/',
			scope: '/',
			display: 'standalone',
			background_color: '#ffffff',
			theme_color: '#ffffff',
			categories: ['games'],
			icons: [
				{src: 'icon-192.png', sizes: '192x192', type: 'image/png'},
				{src: 'icon-512.png', sizes: '512x512', type: 'image/png'},
				{src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'}
			]
		},
		workbox: {
			// the app itself, so it opens offline; not the help's 400 kB overlay template
			globPatterns: ['**/*.{js,css,html,ico,svg,webmanifest}', 'assets/*.{webp,json}'],
			// the 3D board's chunk is over the 2 MB default once three.js grows
			maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
			navigateFallback: 'index.html',
			// the ratings page is its own page, not a route of the app
			navigateFallbackDenylist: [/^\/ratings/],
			// board textures, pieces and sounds: kept as they are first used, not all up front
			runtimeCaching: [
				{urlPattern: ({url, sameOrigin}) => sameOrigin && url.pathname.startsWith('/images/'), handler: 'CacheFirst',
					options: {cacheName: 'images', expiration: {maxEntries: 200}}},
				{urlPattern: ({url, sameOrigin}) => sameOrigin && url.pathname.startsWith('/audio/'), handler: 'CacheFirst',
					options: {cacheName: 'audio', rangeRequests: true, cacheableResponse: {statuses: [200]}}}
			]
		}
	})],
	build: {
		rollupOptions: {input: ['index.html', 'ratings.html']}
	}
});
