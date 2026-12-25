// The games history from the API (GET /v1/games-history), a page at a time, and the search over it.
import {ref}from 'vue';
import type {LocationQuery}from 'vue-router';
import {apiUrl}from '../../shared/api.ts';

// a games row, as the API sends it
export interface GameRow{
	id: number;
	// start time, ms since the epoch
	date: number;
	size: number;
	player_white: string;
	player_black: string;
	// moves in the server's format, comma-separated
	notation: string;
	result: string;
	// seconds
	timertime: number;
	timerinc: number;
	rating_white: number;
	rating_black: number;
	rating_change_white: number;
	rating_change_black: number;
	unrated: number;
	tournament: number;
	increment_scales: number;
	// half flats
	komi: number;
	// -1 is the size's standard count
	pieces: number;
	capstones: number;
	extra_time_amount: number;
	extra_time_trigger: number;
	opening: string;
}

export interface GamesList{
	items: GameRow[];
	total: number;
	// from 1
	page: number;
	perPage: number;
	totalPages: number;
}

// The search, as the URL holds it: the API's names, except the dates (from and to, days in UTC, which the API
// takes as one ms range) and mirror, on unless "false".
export interface Search{
	id: string;
	player_white: string;
	player_black: string;
	game_result: string;
	size: string;
	// half flats, as the API takes it: 4 is a komi of 2
	komi: string;
	type: string;
	from: string;
	to: string;
	mirror: boolean;
}

export const SEARCH_KEYS = ['id', 'player_white', 'player_black', 'game_result', 'size', 'komi', 'type', 'from', 'to'] as const;
export const emptySearch = (): Search => ({id: '', player_white: '', player_black: '', game_result: '', size: '', komi: '', type: '', from: '', to: '', mirror: true});
// the list's last search and page, as its URL held them: the header's link goes back to them, after a review
export const lastQuery = ref<LocationQuery>({});
// and how far down its list was scrolled
export const lastScroll = ref(0);
// and the last game acted on (its PTN, or opened to review), marked on the list for coming back to
export const lastGame = ref<number | null>(null);
export const PAGE_SIZES = [25, 50, 100, 250];
export const DEFAULT_PAGE_SIZE = 50;

// an ID filter the API takes: 5, 5-10 or 5,7,9
export const validId = (id: string) => !id || /^\d+(-\d+|(,\d+)*)$/.test(id);

const DAY = 24 * 60 * 60 * 1000;
// a yyyy-mm-dd day's first ms, in UTC
const dayStart = (day: string) => Date.parse(day + 'T00:00:00Z');

// The days as the API's date filter, in ms: both a range, one a bound (the API's > and < leave it out, so one
// ms past the day is given); none, or a day that isn't one, no filter.
export function dateFilter(from: string, to: string): string{
	// days given the wrong way round are the same range
	if(from && to && from > to){[from, to] = [to, from];}
	const start = from ? dayStart(from) : NaN;
	const end = to ? dayStart(to) + DAY - 1 : NaN;
	if(!isNaN(start) && !isNaN(end)){return `${start}-${end}`;}
	if(!isNaN(start)){return `>${start - 1}`;}
	if(!isNaN(end)){return `<${end + 1}`;}
	return '';
}

// the search as the API's query parameters
export function searchParams(search: Search): Record<string, string>{
	const params: Record<string, string> = {};
	for(const key of SEARCH_KEYS){
		if(key !== 'from' && key !== 'to' && search[key]){params[key] = search[key];}
	}
	const date = dateFilter(search.from, search.to);
	if(date){params.date = date;}
	if(search.mirror){params.mirror = 'true';}
	return params;
}

async function get<T>(path: string): Promise<T>{
	const response = await fetch(`${apiUrl()}/v1/games-history${path}`);
	if(!response.ok){throw new Error(`Games history request failed: ${response.status}`);}
	return response.json();
}

// a page (from 1) of the games the search finds, newest first
export function fetchGames(search: Search, page: number, perPage: number): Promise<GamesList>{
	return get(`?${new URLSearchParams({...searchParams(search), limit: String(perPage), page: String(page - 1)})}`);
}

export const fetchGame = (id: number | string) => get<GameRow>(`/${id}`);

// the downloadable games database: its size in bytes and when it was made
export const fetchDatabase = () => get<{size: number; mtimeMs: number}>('/db');
