import {defineComponent}from 'vue';
import {createRouter, createWebHistory, type LocationQuery, type LocationQueryRaw, type RouteRecordRaw}from 'vue-router';

// The page is still the old one; each screen gets its route as it moves to Vue.
const routes: RouteRecordRaw[] = [
	{path: '/', name: 'home', component: defineComponent({render: () => null})},
	// unknown paths land on the home screen; the query stays, as ?load= opens a game
	{path: '/:unknown(.*)*', redirect: (to) => ({path: '/', query: to.query, hash: to.hash})}
];

export function makeRouter(history = createWebHistory(import.meta.env.BASE_URL)){
	return createRouter({history, routes, parseQuery, stringifyQuery});
}

// Queries are read and written as the site's share links are: encodeURIComponent, where + is a plus
// (as in a PTN move like a1+), not a space. The router rewrites the address when it starts, and the
// old page reads ?load= with decodeURIComponent, so both must agree on what the text means.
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
