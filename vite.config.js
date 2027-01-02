import {defineConfig}from 'vite';
import vue from '@vitejs/plugin-vue';
import {VitePWA}from 'vite-plugin-pwa';
import {createHash}from 'node:crypto';

// The Content Security Policy: where the page may load scripts, connect, and embed frames from, so script a
// message or an API response sneaks in doesn't run. Inline scripts (the analytics snippets) run only by their
// hash, which the build works out, so a change to one needs nothing here.
const CSP = {
	'default-src': ["'self'"],
	'script-src': ["'self'", 'https://www.googletagmanager.com', 'https://js-agent.newrelic.com'],
	// Vue writes style attributes, and its static markup carries them
	'style-src': ["'self'", "'unsafe-inline'"],
	// custom pieces and textures are data: and blob: URLs
	'img-src': ["'self'", 'data:', 'blob:', 'https://*.google-analytics.com', 'https://*.googletagmanager.com'],
	'font-src': ["'self'", 'data:'],
	'connect-src': ["'self'", 'data:', 'blob:',
		// the game server and the API (api.playtak.com, api.beta.playtak.com)
		'https://*.playtak.com', 'wss://playtak.com', 'wss://*.playtak.com',
		'https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com', 'https://bam.nr-data.net',
		// a local server, as development and the e2e build use (src/shared/api.ts, connection.ts)
		'http://localhost:9998', 'ws://localhost:9999', 'http://127.0.0.1:9998', 'ws://127.0.0.1:9999'],
	// the 2D board
	'frame-src': ['https://ptn.ninja', 'https://next.ptn.ninja'],
	'media-src': ["'self'"],
	'worker-src': ["'self'"],
	'manifest-src': ["'self'"],
	'object-src': ["'none'"],
	'base-uri': ["'self'"],
	'form-action': ["'self'"]
};

export default defineConfig({
	plugins: [vue(), {
		// the CSP as the page's first meta tag, with a hash for each inline script; builds only, as the dev
		// server's own inline scripts and hot reload would need more let through
		name: 'content-security-policy',
		apply: 'build',
		transformIndexHtml: {
			order: 'post',
			handler(html){
				const hashes = [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)]
					.map(([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`);
				const policy = Object.entries({...CSP, 'script-src': [...CSP['script-src'], ...hashes]})
					.map(([name, sources]) => `${name} ${sources.join(' ')}`).join('; ');
				const charset = '<meta charset="utf-8" />';
				if(!html.includes(charset)){throw new Error(`content-security-policy: ${charset} not found in index.html`);}
				return html.replace(charset, `${charset}\n\t\t<meta http-equiv="Content-Security-Policy" content="${policy}" />`);
			}
		}
	}, {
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
			// board textures, pieces and sounds: kept as they are first used, not all up front
			runtimeCaching: [
				{urlPattern: ({url, sameOrigin}) => sameOrigin && url.pathname.startsWith('/images/'), handler: 'CacheFirst',
					options: {cacheName: 'images', expiration: {maxEntries: 200}}},
				{urlPattern: ({url, sameOrigin}) => sameOrigin && url.pathname.startsWith('/audio/'), handler: 'CacheFirst',
					options: {cacheName: 'audio', rangeRequests: true, cacheableResponse: {statuses: [200]}}}
			]
		}
	})]
});
