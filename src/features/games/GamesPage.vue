<script setup lang="ts">
// The games history: games a page at a time, newest first, found by the search dialog, with the columns you
// choose. Each game's PTN can be read, copied, downloaded, or opened to review. The URL holds the search and
// page, to share them; the old site's links to a game (/games/123/view and the like) still open it.
import {computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch}from 'vue';
import {useRoute, useRouter, type LocationQuery}from 'vue-router';
import PageLayer from '../../shared/ui/PageLayer.vue';
import Table from '../../shared/ui/Table.vue';
import Button from '../../shared/ui/Button.vue';
import Menu from '../../shared/ui/Menu.vue';
import Pager from '../../shared/ui/Pager.vue';
import LoadingIcon from '../../shared/ui/LoadingIcon.vue';
import EyeIcon from '../../shared/icons/EyeIcon.vue';
import CopyIcon from '../../shared/icons/CopyIcon.vue';
import DownloadIcon from '../../shared/icons/DownloadIcon.vue';
import {showDialog}from '../../shared/ui/dialogs.ts';
import {notify}from '../../shared/notify.ts';
import SearchDialog from './SearchDialog.vue';
import PtnDialog from './PtnDialog.vue';
import InfoDialog from './InfoDialog.vue';
import {DEFAULT_PAGE_SIZE, emptySearch, lastGame, lastQuery, lastScroll, fetchGame, fetchGames, PAGE_SIZES, SEARCH_KEYS, type GameRow, type GamesList, type Search}from './api.ts';
import {clockText, dateText, extraText, gamePTN, ptnFileName, ratingText, rulesLines, typeText}from './format.ts';

// an old link to one game: /games/123, or with /view, /playtakviewer or /ninjaviewer
const {id, action} = defineProps<{id?: string; action?: string}>();

const route = useRoute();
const router = useRouter();
const list = ref<GamesList | null>(null);
const loading = ref(false);
const failed = ref(false);
const root = useTemplateRef<HTMLElement>('root');

const one = (v: LocationQuery[string]) => String((Array.isArray(v) ? v[0] : v) ?? '');
// the search and page the URL holds
const view = computed(() => {
	const q = route.query;
	const search = emptySearch();
	for(const key of SEARCH_KEYS){search[key] = one(q[key]);}
	search.mirror = one(q.mirror) !== 'false';
	const perPage = Number(one(q.perPage));
	return {search, page: Math.max(1, Math.floor(Number(one(q.page))) || 1), perPage: PAGE_SIZES.includes(perPage) ? perPage : DEFAULT_PAGE_SIZE};
});
const searching = computed(() => SEARCH_KEYS.some((key) => view.value.search[key]));

const scroller = () => root.value?.querySelector('.games__scroll');
// back on the search and page last left (the header's link, or Back): its list where it was scrolled, once
let returnTo = JSON.stringify(route.query) === JSON.stringify(lastQuery.value) ? lastScroll.value : 0;
onBeforeUnmount(() => {
	lastScroll.value = scroller()?.scrollTop ?? 0;
});

// an answer to an older request is dropped
let asked = 0;
async function load(){
	const mine = ++asked;
	loading.value = true;
	failed.value = false;
	try{
		const page = await fetchGames(view.value.search, view.value.page, view.value.perPage);
		if(mine !== asked){return;}
		list.value = page;
		await nextTick();
		scroller()?.scrollTo(0, returnTo);
		returnTo = 0;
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
watch(view, load, {immediate: true});
watch(() => route.query, (query) => {
	// not an old link's /games/123, nor the page being left
	if(route.name === 'games'){lastQuery.value = query;}
}, {immediate: true});

// a view's URL, defaults left out
function linkTo(search: Search, page = 1, perPage = view.value.perPage){
	const query: Record<string, string> = {};
	for(const key of SEARCH_KEYS){
		if(search[key]){query[key] = search[key];}
	}
	if(!search.mirror){query.mirror = 'false';}
	if(page > 1){query.page = String(page);}
	if(perPage !== DEFAULT_PAGE_SIZE){query.perPage = String(perPage);}
	return {path: '/games', query};
}
const go = (search: Search, page?: number, perPage?: number) => void router.push(linkTo(search, page, perPage));
const goToPage = (page: number) => go(view.value.search, page);
// a new page size opens the page holding the first game shown
function resize(size: number){
	const first = list.value ? (list.value.page - 1) * list.value.perPage : 0;
	go(view.value.search, Math.floor(first / size) + 1, size);
}
// a player's name finds their games, either color
const playerLink = (color: 'white' | 'black', name: string) => linkTo({...emptySearch(), [`player_${color}`]: name});

// the columns, and the ones shown, kept for the next visit
const COLUMNS = [
	{key: 'id', label: 'ID'}, {key: 'size', label: 'Size'}, {key: 'rules', label: 'Rules'}, {key: 'clock', label: 'Clock'},
	{key: 'white', label: 'White'}, {key: 'black', label: 'Black'}, {key: 'result', label: 'Result'}, {key: 'date', label: 'Time UTC'},
	{key: 'type', label: 'Type'}, {key: 'notation', label: 'Notation'}, {key: 'review', label: 'Review'}
];
const COLUMNS_KEY = 'games-columns';
function savedColumns(){
	try{
		const saved = JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? 'null');
		if(Array.isArray(saved)){return COLUMNS.map((c) => c.key).filter((key) => saved.includes(key));}
	}
	catch{
		// a broken setting is the default
	}
	return COLUMNS.map((c) => c.key);
}
const shown = ref(savedColumns());
watch(shown, (keys) => localStorage.setItem(COLUMNS_KEY, JSON.stringify(keys)));
const visible = computed(() => COLUMNS.filter((c) => shown.value.includes(c.key)));
const show = (key: string) => shown.value.includes(key);
function toggleColumn(key: string){
	shown.value = show(key) ? shown.value.filter((k) => k !== key) : COLUMNS.map((c) => c.key).filter((k) => k === key || show(k));
}

// a game's PTN: read, copied, downloaded, or opened to review
const ptnGame = ref<GameRow | null>(null);
function readPTN(game: GameRow){
	lastGame.value = game.id;
	ptnGame.value = game;
	showDialog('games-ptn');
}
function copyPTN(game: GameRow){
	lastGame.value = game.id;
	navigator.clipboard.writeText(gamePTN(game)).then(
		() => notify('success', `Copied game ${game.id}'s PTN to the clipboard`),
		() => notify('danger', 'Unable to copy the PTN!')
	);
}
function downloadPTN(game: GameRow){
	lastGame.value = game.id;
	const link = document.createElement('a');
	link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(gamePTN(game));
	link.download = ptnFileName(game);
	link.click();
}
const reviewUrl = (game: GameRow) => '/?load=' + encodeURIComponent(gamePTN(game));
const ninjaUrl = (game: GameRow) => 'https://ptn.ninja/' + encodeURIComponent(gamePTN(game));

// an old link to a game: reviewed where it said, else its PTN shown over the list
watch(() => id, async(gameId) => {
	if(!gameId){return;}
	try{
		const game = await fetchGame(gameId);
		if(action === 'playtakviewer'){void router.replace(reviewUrl(game));}
		else if(action === 'ninjaviewer'){window.location.replace(ninjaUrl(game));}
		else{readPTN(game);}
	}
	catch(error){
		console.error(error);
		notify('danger', `Game ${gameId} couldn't be found`);
	}
}, {immediate: true});
</script>

<template>
	<PageLayer>
		<main ref="root" class="games">
			<div class="games__tools display--flex justify-content--space-between align-items--center flex-wrap--wrap gap--8">
				<span class="display--flex align-items--center gap--8">
					<Button variant="primary" pill slim @click="showDialog('games-search')">Search</Button>
					<Button v-if="searching" pill slim @click="go(emptySearch())">Clear search</Button>
				</span>
				<span class="display--flex align-items--center gap--8">
					<Menu id="games-columns-menu" aria-labelledby="games-columns">
						<template #toggle="toggle">
							<Button id="games-columns" pill slim v-bind="toggle" class="dropdown-toggle">Columns</Button>
						</template>
						<!-- ticking one keeps the menu open, for the next -->
						<div @click.stop>
							<label v-for="c in COLUMNS" :key="c.key" class="dropdown-item games__column">
								<input type="checkbox" :checked="show(c.key)" @change="toggleColumn(c.key)"> {{ c.label }}
							</label>
						</div>
					</Menu>
					<Button pill slim @click="showDialog('games-info')">Info</Button>
				</span>
			</div>
			<p v-if="failed" class="games__notice" role="alert">
				The games couldn't be loaded.
				<Button slim pill @click="load()">Try again</Button>
			</p>
			<LoadingIcon v-else-if="loading && !list" />
			<!-- only the table scrolls, under its header row -->
			<div v-if="list && !failed" class="games__scroll">
				<Table class="games__table" :class="{'games__table--loading': loading}">
					<template #head>
						<th v-for="c in visible" :key="c.key">{{ c.label }}</th>
					</template>
					<tr v-for="g in list.items" :key="g.id" :data-id="g.id" :class="{'games__row--last': g.id === lastGame}">
						<td v-if="show('id')">{{ g.id }}</td>
						<td v-if="show('size')">{{ g.size }}x{{ g.size }}</td>
						<td v-if="show('rules')"><template v-for="(line, i) in rulesLines(g)" :key="line"><br v-if="i">{{ line }}</template></td>
						<td v-if="show('clock')">
							<span :title="g.increment_scales ? 'n is the move number' : undefined">{{ clockText(g) }}</span>
							<template v-if="extraText(g)"><br><span title="Extra time, added at that move">{{ extraText(g) }}</span></template>
						</td>
						<td v-if="show('white')">
							<RouterLink :to="playerLink('white', g.player_white)" :title="'Find ' + g.player_white + '\'s games'">{{ g.player_white }}</RouterLink>
							<br>{{ ratingText(g, 'white') }}
						</td>
						<td v-if="show('black')">
							<RouterLink :to="playerLink('black', g.player_black)" :title="'Find ' + g.player_black + '\'s games'">{{ g.player_black }}</RouterLink>
							<br>{{ ratingText(g, 'black') }}
						</td>
						<td v-if="show('result')">{{ g.result }}</td>
						<td v-if="show('date')" class="games__date">{{ dateText(g.date) }}</td>
						<td v-if="show('type')">{{ typeText(g) }}</td>
						<td v-if="show('notation')" class="games__notation">
							<Button variant="transparent" class="games__icon" aria-label="Show the PTN" title="Show the PTN" @click="readPTN(g)"><EyeIcon /></Button>
							<Button variant="transparent" class="games__icon" aria-label="Copy the PTN" title="Copy the PTN" @click="copyPTN(g)"><CopyIcon /></Button>
							<Button variant="transparent" class="games__icon" aria-label="Download the PTN" title="Download the PTN" @click="downloadPTN(g)"><DownloadIcon /></Button>
						</td>
						<td v-if="show('review')">
							<!-- the same tab: a second tab's connection would drop this one's -->
							<RouterLink :to="reviewUrl(g)" @click="lastGame = g.id">Play Tak</RouterLink><br>
							<a :href="ninjaUrl(g)" target="_blank" rel="noopener noreferrer" @click="lastGame = g.id">PTN Ninja</a>
						</td>
					</tr>
				</Table>
				<p v-if="!list.items.length" class="games__notice">No games match the search.</p>
			</div>
			<Pager v-if="list && !failed" :list :sizes="PAGE_SIZES" :disabled="loading" @page="goToPage" @size="resize" />
		</main>
		<SearchDialog :search="view.search" @find="(search) => go(search)" />
		<PtnDialog :game="ptnGame" @copy="copyPTN" @download="downloadPTN" />
		<InfoDialog />
	</PageLayer>
</template>

<style scoped>
/* the layer's height, as the page doesn't scroll: the table does, between the tools and the pager */
.games {
	display: flex;
	flex-direction: column;
	box-sizing: border-box;
	height: 100%;
	max-width: 1400px;
	margin: 0 auto;
	padding: var(--space-3);
	color: var(--primary-font-color);
}
.games__row--last {
	/* a lighter take on the ratings page's picked row: a reminder, not a selection */
	background-color: color-mix(in srgb, var(--warning-color) 10%, transparent);
	box-shadow: inset 2px 0 color-mix(in srgb, var(--warning-color) 70%, transparent);
}
.games__scroll {
	flex: 1;
	min-height: 0;
	overflow: auto;
	margin-top: var(--space-3);
}
.games__notice {
	margin: var(--space-3) 0;
}
.games__table--loading {
	opacity: .5;
}
/* the head row sticks whole, its lines as shadows: collapsed borders don't stick and let rows show through */
.games__table :deep(thead) {
	position: sticky;
	top: 0;
	z-index: 1;
	background-color: var(--primary-bg-color);
	box-shadow: inset 0 -2px var(--primary-border-color);
}
.games__table :deep(.data-table__head-row) {
	border-top: none;
}
.games__date {
	white-space: nowrap;
}
.games__notation {
	white-space: nowrap;
}
.games__icon {
	display: inline-flex;
	padding: 4px;
}
.games__icon svg {
	width: 20px;
	height: 20px;
	fill: var(--primary-fill-color);
}
.games__column {
	display: flex;
	align-items: center;
	gap: 8px;
	cursor: pointer;
}
</style>
