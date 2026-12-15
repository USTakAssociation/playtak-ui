// @vitest-environment happy-dom
import {beforeEach, describe, expect, it, vi}from 'vitest';
import {createMemoryHistory}from 'vue-router';
import {createPinia}from 'pinia';
import {mount}from '@vue/test-utils';
import App from '../../src/App.vue';
import {makeRouter}from '../../src/router/index.ts';

// the pages ask the API for their lists; these tests are about the routes, so no request ever goes out or answers
beforeEach(() => {
	vi.stubGlobal('fetch', () => new Promise(() => {}));
});

async function open(url: string){
	const router = makeRouter(createMemoryHistory());
	await router.push(url);
	await router.isReady();
	const app = mount(App, {global: {plugins: [createPinia(), router]}});
	return {router, app};
}

describe('router', () => {
	it('opens the home screen at /', async() => {
		const {router} = await open('/');
		expect(router.currentRoute.value.name).toBe('home');
	});

	it('sends an unknown path home, keeping ?load= and the hash', async() => {
		const {router} = await open('/no/such/page?load=x4%2F1%20a1+&x=1#top');
		const {path, query, hash, fullPath} = router.currentRoute.value;
		expect({path, query, hash}).toEqual({path: '/', query: {load: 'x4/1 a1+', x: '1'}, hash: '#top'});
		// the old page reads ?load= with decodeURIComponent: whatever the router writes must read back the same
		expect(decodeURIComponent(fullPath.split('?load=')[1].split('&')[0])).toBe('x4/1 a1+');
	});

	it('reads and writes queries as the site\'s share links do, + being a plus', async() => {
		const {parseQuery, stringifyQuery} = await import('../../src/router/index.ts');
		expect(parseQuery('?load=1.%20a1+%2B&flag&a=1&a=2&bad=%E0%A4%A')).toEqual({load: '1. a1++', flag: null, a: ['1', '2'], bad: '%E0%A4%A'});
		expect(stringifyQuery({load: '1. a1+', flag: null, a: ['1', '2'], gone: undefined})).toBe('load=1.%20a1%2B&flag&a=1&a=2');
	});

	it('lays out the page, with a place for each board, its dialogs closed', async() => {
		const {app} = await open('/');
		const dialogs = app.findAll('dialog');
		expect(dialogs.map((d) => d.attributes('id'))).toContain('creategamemodal');
		expect(dialogs.filter((d) => (d.element as HTMLDialogElement).open)).toEqual([]);
		expect(app.find('#gamecanvas').exists() && app.find('#ninja').exists()).toBe(true);
	});

	it('has the events on a page of their own', async() => {
		const {router} = await open('/events');
		expect(router.currentRoute.value.name).toBe('events');
	});

	it('sends the old ratings page to /ratings, keeping the player in the hash', async() => {
		const {router} = await open('/ratings.html#bcreature');
		const {path, hash, name} = router.currentRoute.value;
		expect({path, hash, name}).toEqual({path: '/ratings', hash: '#bcreature', name: 'ratings'});
	});
});
