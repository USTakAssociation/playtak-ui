import {defineConfig}from 'vite';
import vue from '@vitejs/plugin-vue';

// shortcut: VITE_BOARD=ecs builds with the ECS board in place of board.js, settings.js and custom-pieces.js,
// for checking it against the tests; goes when those scripts are deleted
const ecsBoard = process.env.VITE_BOARD === 'ecs';

export default defineConfig({
	plugins: [vue(), {
		name: 'ecs-board',
		transformIndexHtml: (html) => ecsBoard ? html.replace(/\s*<script defer src="js\/(board|settings|custom-pieces)\.js"><\/script>/g, '') : html
	}],
	build: {
		rollupOptions: {input: ['index.html', 'ratings.html']}
	}
});
