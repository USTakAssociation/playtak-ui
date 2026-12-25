import {defineConfig}from '@playwright/test';

export default defineConfig({
	testDir: './tests/e2e',
	// .e2e.js so vitest's default *.test.js / *.spec.js pattern never picks these up
	testMatch: '**/*.e2e.js',
	// references are recorded on macOS: WebGL renders differently on other platforms
	snapshotPathTemplate: '{testDir}/__screenshots__/{testFilePath}/{arg}{ext}',
	fullyParallel: true,
	// CI's runners are slower, with software WebGL: a test that passes only on its retry is reported as flaky
	retries: process.env.CI ? 1 : 0,
	reporter: [['list'], ['html', {open: 'never'}]],
	use: {
		baseURL: 'http://localhost:3100',
		viewport: {width: 1280, height: 800},
		deviceScaleFactor: 1,
		browserName: 'chromium',
		// page.route cannot see what a service worker answers; tests/e2e/pwa.e2e.js turns it back on
		serviceWorkers: 'block',
		// headless Chromium has no GPU; SwiftShader gives software WebGL that renders the same on every run
		launchOptions: {args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']}
	},
	expect: {
		toHaveScreenshot: {
			// shortcut: one global tolerance; loosen per test if the three.js upgrade needs it
			maxDiffPixelRatio: Number(process.env.SCREENSHOT_TOLERANCE ?? 0),
			// any colour change counts: the default 0.2 let a 28% brightness change through, and SwiftShader renders the same every run
			threshold: 0
		}
	},
	webServer: {
		// the production build plus the tests' page globals (tests/e2e/page-hooks.ts)
		command: 'pnpm build --mode e2e && pnpm preview --port 3100 --strictPort',
		url: 'http://localhost:3100',
		reuseExistingServer: !process.env.CI
	}
});
