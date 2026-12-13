import {defineComponent}from 'vue';
import {createRouter, createWebHistory, type LocationQuery, type LocationQueryRaw, type RouteRecordRaw}from 'vue-router';

// Screens get routes as they move to Vue. Home is the board; another page covers it (App.vue), and the header,
// the connection and any game carry on underneath.
const routes: RouteRecordRaw[] = [
	{path: '/', name: 'home', component: defineComponent({render: () => null})},
	{path: '/ratings', name: 'ratings', component: () => import('../features/ratings/RatingsPage.vue')},
	{path: '/events', name: 'events', component: () => import('../features/landing/EventsPage.vue')},
	{path: '/games', name: 'games', component: () => import('../features/games/GamesPage.vue')},
	// the old games site's addresses, which links around the web still use: its search, and a game's PTN or review
	{path: '/games/search', redirect: (to) => ({path: '/games', query: to.query})},
	{path: '/games/:id(\\d+)/:action(view|playtakviewer|ninjaviewer)?', name: 'game', component: () => import('../features/games/GamesPage.vue'), props: true},
	// the old page's address: its #name links keep working
	{path: '/ratings.html', redirect: (to) => ({path: '/ratings', hash: to.hash})},
	// unknown paths land on the home screen; the query stays, as ?load= opens a game
	{path: '/:unknown(.*)*', redirect: (to) => ({path: '/', query: to.query, hash: to.hash})}
];

export function makeRouter(history = createWebHistory(import.meta.env.BASE_URL)){
	return createRouter({history, routes, parseQuery, stringifyQuery});
}

// Queries use encodeURIComponent, where + is a plus (PTN's a1+), not a space, matching share links and ?load=.
export function parseQuery(search: string): LocationQuery{
	const query: LocationQuery = {};
	for(const part of search.replace(/^\?/, '').split('&')){
		if(!part){continue;}
		const at = part.indexOf('=');
		const key = decode(at < 0 ? part : part.slice(0, at));
		const value = at < 0 ? null : decode(part.slice(at + 1));
		const before = query[key];
		query[key] = before === undefined ? value : [...(Array.isArray(before) ? before : [before]), value];
	}
	return query;
}

export function stringifyQuery(query: LocationQueryRaw = {}): string{
	return Object.entries(query).flatMap(([key, value]) => (Array.isArray(value) ? value : [value])
		.filter((v) => v !== undefined)
		.map((v) => v === null ? encodeURIComponent(key) : `${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`)
	).join('&');
}

// a malformed escape stays as written, as a browser would show it
function decode(text: string){
	try{
		return decodeURIComponent(text);
	}
	catch{
		return text;
	}
}
