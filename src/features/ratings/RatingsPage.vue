<script setup lang="ts">
// The ratings list: rated players a page at a time, a name search, and /ratings#name opening that player's
// page with their row picked out. Clicking a rank links to that player. The URL holds the view, to share it.
import {computed, nextTick, ref, useTemplateRef, watch}from 'vue';
import {useRoute, useRouter}from 'vue-router';
import Table from '../../shared/ui/Table.vue';
import Input from '../../shared/ui/Input.vue';
import Button from '../../shared/ui/Button.vue';
import LoadingIcon from '../../shared/ui/LoadingIcon.vue';
import Select from '../../shared/ui/Select.vue';
import PageLayer from '../../shared/ui/PageLayer.vue';
import {DEFAULT_SORT, fetchRatings, firstOrder, PAGE_SIZES, SORTS, type Order, type RatingsList, type Sort}from './api.ts';

const route = useRoute();
const router = useRouter();
const list = ref<RatingsList | null>(null);
// the search box's text; the search shown is the URL's
const search = ref('');
const loading = ref(false);
const failed = ref(false);
// a #name who isn't on the list
const missing = ref('');
const root = useTemplateRef<HTMLElement>('root');

// The URL is the view, so a link shares it: ?q=&page=&perPage=&sort=&order= pick a page of the list, and #name
// opens that player's page, in that order, with their row picked out (q and page then don't apply).
interface View{q: string; page: number; perPage: number; sort: Sort; order: Order}
const one = (v: unknown) => String((Array.isArray(v) ? v[0] : v) ?? '');
const view = computed(() => {
	const perPage = Number(one(route.query.perPage));
	const sort = SORTS.find((s) => s === one(route.query.sort)) ?? DEFAULT_SORT;
	const order = one(route.query.order);
	return {
		name: decodeURIComponent(route.hash.slice(1)),
		q: one(route.query.q),
		page: Math.max(1, Math.floor(Number(one(route.query.page))) || 1),
		perPage: PAGE_SIZES.includes(perPage) ? perPage : 100,
		sort,
		order: order === 'asc' || order === 'desc' ? order : firstOrder(sort)
	};
});
const historyUrl = (name: string) => `https://www.playtak.com/games/search?player_white=${encodeURIComponent(name)}&mirror=true`;

// the last request asked for, so it can be tried again; an answer to an older one is dropped
let last: Parameters<typeof fetchRatings>[0] = {};
let asked = 0;
async function load(options: Parameters<typeof fetchRatings>[0]){
	last = options;
	const mine = ++asked;
	loading.value = true;
	failed.value = false;
	try{
		const page = await fetchRatings(options);
		if(mine !== asked){return;}
		if(page){
			list.value = page;
			return;
		}
		// the player isn't listed: say so over the first page
		missing.value = options.player!;
		await load({perPage: options.perPage});
	}
	catch(error){
		if(mine !== asked){return;}
		console.error(error);
		failed.value = true;
	}
	finally{
		if(mine === asked){loading.value = false;}
	}
}

watch(view, async({name, q, page, perPage, sort, order}) => {
	search.value = q;
	missing.value = '';
	// the API's own order goes unsaid
	const sorted = sort === DEFAULT_SORT && order === 'desc' ? {} : {sort, order};
	if(!name){
		await load({page, search: q, perPage, ...sorted});
		root.value?.querySelector('.ratings__scroll')?.scrollTo(0, 0);
		return;
	}
	// a player on the unsearched page shown (a rank clicked) needs no request
	const shown = list.value?.items.some((p) => p.name === name) && list.value.perPage === perPage && !last.search
		&& last.sort === sorted.sort && last.order === sorted.order;
	if(!shown){await load({player: name, perPage, ...sorted});}
	await nextTick();
	root.value?.querySelector(`[data-name="${CSS.escape(name)}"]`)?.scrollIntoView({block: 'center'});
}, {immediate: true});

// a new view: its URL, defaults left out
function go({q = '', page = 1, perPage = 100, sort = DEFAULT_SORT, order = firstOrder(sort)}: Partial<View>, name = ''){
	const query: Record<string, string> = {};
	if(q){query.q = q;}
	if(page > 1){query.page = String(page);}
	if(perPage !== 100){query.perPage = String(perPage);}
	if(sort !== DEFAULT_SORT){query.sort = sort;}
	if(order !== firstOrder(sort)){query.order = order;}
	void router.push({query, hash: name && '#' + name});
}

// the view's size and order, which a new search or a picked player keeps
const kept = () => ({perPage: view.value.perPage, sort: view.value.sort, order: view.value.order});
const goToPage = (page: number) => go({...view.value, page});
const find = () => go({...kept(), q: search.value.trim()});
// a link to this player: the hash, as the old page set it
const pick = (name: string) => go(kept(), name);

// a new page size keeps the picked player, or opens the page holding the first row shown
function resize(size: number){
	if(view.value.name){
		go({...kept(), perPage: size}, view.value.name);
		return;
	}
	const first = list.value ? (list.value.page - 1) * list.value.perPage : 0;
	go({...view.value, page: Math.floor(first / size) + 1, perPage: size});
}

// A column clicked sorts by it, or turns its order round; the picked player stays picked, else the first page.
function sortBy(sort: Sort){
	const {sort: now, order: was, name, q} = view.value;
	const order = sort !== now ? firstOrder(sort) : was === 'asc' ? 'desc' : 'asc';
	go(name ? {...kept(), sort, order} : {...kept(), q, sort, order}, name);
}

const columns: {label: string; sort?: Sort}[] = [
	{label: 'Rank'},
	{label: 'Player', sort: 'name'},
	{label: 'Rating', sort: 'participation_rating'},
	{label: 'Active rating', sort: 'rating'},
	{label: 'Games', sort: 'ratedgames'}
];
const ariaSort = (sort?: Sort) => sort && sort === view.value.sort ? (view.value.order === 'asc' ? 'ascending' : 'descending') : undefined;

// the shown rows, as "101–200 of 250"
const range = (l: RatingsList) => l.total ? `${(l.page - 1) * l.perPage + 1}–${Math.min(l.page * l.perPage, l.total)} of ${l.total.toLocaleString()}` : '0 of 0';

// Material's page icons: first, previous, next, last
const pageButtons = (l: RatingsList) => [
	{label: 'First page', page: 1, off: l.page <= 1, path: 'M18.41 16.59 13.82 12l4.59-4.59L17 6l-6 6 6 6zM6 6h2v12H6z'},
	{label: 'Previous page', page: l.page - 1, off: l.page <= 1, path: 'M15.41 7.41 14 6l-6 6 6 6 1.41-1.41L10.83 12z'},
	{label: 'Next page', page: l.page + 1, off: l.page >= l.totalPages, path: 'M10 6 8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z'},
	{label: 'Last page', page: l.totalPages, off: l.page >= l.totalPages, path: 'M5.59 7.41 10.18 12l-4.59 4.59L7 18l6-6-6-6zM16 6h2v12h-2z'}
];
</script>

<template>
	<PageLayer class="ratings">
		<main ref="root" class="ratings__page">
			<p class="ratings__credit">
				Rating system used by Playtak was developed by
				<a href="https://github.com/NoHatCoder" target="_blank" rel="noopener noreferrer">NohatCoder</a>.
				Explanation of rating system:
				<a href="http://nohatcoder.dk/2015-03-22-1.html" target="_blank" rel="noopener noreferrer">Elo rating in online games</a>
			</p>
			<form class="ratings__search display--flex justify-content--end align-items--center gap--8" role="search" @submit.prevent="find">
				<Input v-model="search" type="search" class="ratings__search-box" placeholder="Find a player" aria-label="Find a player" maxlength="20" />
				<Button variant="primary" slim pill type="submit" :disabled="loading">Search</Button>
			</form>
			<p v-if="missing" class="ratings__notice" role="status">{{ missing }} isn't on the ratings list.</p>
			<p v-if="failed" class="ratings__notice" role="alert">
				The ratings couldn't be loaded.
				<Button slim pill @click="load(last)">Try again</Button>
			</p>
			<LoadingIcon v-else-if="loading && !list" />
			<!-- only the table scrolls, under its header row -->
			<div v-if="list && !failed" class="ratings__scroll">
				<Table class="ratings__table" :class="{'ratings__table--loading': loading}">
					<template #head>
						<th v-for="c in columns" :key="c.label" :aria-sort="ariaSort(c.sort)">
							<button v-if="c.sort" type="button" class="ratings__sort" :title="'Sort by ' + c.label.toLowerCase()" @click="sortBy(c.sort)">
								{{ c.label }}
								<!-- Material's arrow, up for ascending -->
								<svg v-if="ariaSort(c.sort)" class="ratings__arrow" :class="{'ratings__arrow--down': view.order === 'desc'}" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 1.41 1.41L11 7.83V20h2V7.83l5.58 5.59L20 12l-8-8z" /></svg>
							</button>
							<template v-else>{{ c.label }}</template>
						</th>
					</template>
					<tr v-for="p in list.items" :key="p.name" :data-name="p.name" :class="{'ratings__row--picked': p.name === view.name}">
						<td>
							<button type="button" class="ratings__rank" :title="'Link to ' + p.name" @click="pick(p.name)">
								<img v-if="p.isbot" src="/images/bot.png" alt="Bot" class="ratings__bot" />
								<template v-else>{{ p.rank === null ? '–' : p.rank + '.' }}</template>
							</button>
						</td>
						<td><a :href="historyUrl(p.name)" target="_blank" rel="noopener noreferrer" :title="p.name + '\'s games'">{{ p.name }}</a></td>
						<td>{{ p.participation_rating === null ? '–' : Math.floor(p.participation_rating) }}</td>
						<td class="ratings__secondary">{{ Math.floor(p.rating) }}</td>
						<td>{{ p.ratedgames }}</td>
					</tr>
				</Table>
				<p v-if="!list.items.length" class="ratings__notice">No players match “{{ view.q }}”.</p>
			</div>
			<nav v-if="list && !failed" class="ratings__pager display--flex justify-content--end align-items--center flex-wrap--wrap gap--16" aria-label="Pages">
				<label class="display--flex align-items--center gap--8">
					Rows per page
					<Select :model-value="view.perPage" class="ratings__per-page" @update:model-value="(size) => resize(Number(size))">
						<option v-for="size in PAGE_SIZES" :key="size" :value="size">{{ size }}</option>
					</Select>
				</label>
				<span class="ratings__range">{{ range(list) }}</span>
				<span class="display--flex">
					<Button v-for="b in pageButtons(list)" :key="b.label" variant="transparent" class="ratings__page-button" :aria-label="b.label" :title="b.label" :disabled="b.off || loading" @click="goToPage(b.page)">
						<svg viewBox="0 0 24 24" aria-hidden="true"><path :d="b.path" /></svg>
					</Button>
				</span>
			</nav>
		</main>
	</PageLayer>
</template>

<style scoped>
/* the layer's height, as the page doesn't scroll: the table does, between the tools and the pager */
.ratings__page {
	display: flex;
	flex-direction: column;
	box-sizing: border-box;
	height: 100%;
	max-width: 760px;
	margin: 0 auto;
	padding: var(--space-3);
	color: var(--primary-font-color);
}
.ratings__scroll {
	flex: 1;
	min-height: 0;
	overflow: auto;
	margin-top: var(--space-3);
}
.ratings__pager {
	padding-top: var(--space-3);
}
.ratings__credit {
	font-size: var(--font-size-sm);
}
.ratings__search-box {
	max-width: 260px;
}
.ratings__notice {
	margin: var(--space-3) 0;
}
.ratings__table--loading {
	opacity: .5;
}
/* the head row sticks whole, its lines as shadows: collapsed borders don't stick and let rows show through */
.ratings__table :deep(thead) {
	position: sticky;
	top: 0;
	z-index: 1;
	background-color: var(--primary-bg-color);
	box-shadow: inset 0 -2px var(--primary-border-color);
}
/* a collapsed border isn't covered by the sticky head's background: rows would show through it */
.ratings__table :deep(.data-table__head-row) {
	border-top: none;
}
.ratings__sort {
	display: inline-flex;
	align-items: center;
	gap: 4px;
	border: none;
	padding: 0;
	background: none;
	color: inherit;
	font: inherit;
	cursor: pointer;
}
.ratings__arrow {
	width: 16px;
	height: 16px;
	fill: currentColor;
}
.ratings__arrow--down {
	transform: rotate(180deg);
}
.ratings__rank {
	border: none;
	padding: 0;
	background: none;
	color: inherit;
	cursor: pointer;
}
.ratings__bot {
	width: 24px;
	height: 24px;
	vertical-align: middle;
}
.ratings__secondary {
	color: var(--secondary-border-color);
}
.ratings__row--picked {
	/* a tint, not a solid color, so the row's text stays readable in either theme */
	background-color: color-mix(in srgb, var(--warning-color) 22%, transparent);
	box-shadow: inset 3px 0 var(--warning-color);
}
.ratings__row--picked .ratings__secondary {
	color: inherit;
}
.ratings__per-page {
	width: auto;
	min-width: 5.5em;
}
.ratings__page-button {
	display: inline-flex;
	padding: 6px;
	border-radius: 50%;
	color: var(--primary-font-color);
}
.ratings__page-button svg {
	width: 24px;
	height: 24px;
	fill: currentColor;
}
.ratings__page-button:disabled {
	opacity: .35;
}
</style>
