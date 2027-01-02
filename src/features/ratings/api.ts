// The ratings list from the API (GET /v1/ratings), a page at a time.
import {apiUrl}from '../../shared/api.ts';

export interface PlayerRating{
	name: string;
	rating: number;
	ratedgames: number;
	maxrating: number;
	participation_rating: number | null;
	isbot: boolean;
	// place in the standings; null for bots and players without a participation rating
	rank: number | null;
}

export interface RatingsList{
	items: PlayerRating[];
	total: number;
	// from 1
	page: number;
	perPage: number;
	totalPages: number;
}

// the page sizes to pick from, under the API's cap of 1000
export const PAGE_SIZES = [25, 50, 100, 250];
// the columns the list can be sorted by; ranks follow participation_rating, highest first, whatever the order
export const SORTS = ['name', 'participation_rating', 'rating', 'ratedgames'] as const;
export type Sort = typeof SORTS[number];
export type Order = 'asc' | 'desc';
export const DEFAULT_SORT: Sort = 'participation_rating';
// names A to Z, numbers highest first
export const firstOrder = (sort: Sort): Order => sort === 'name' ? 'asc' : 'desc';

// the API's longest q
const MAX_QUERY = 20;

// The search box's text as the API's q: "%text%" matches anywhere and ignores case. Text too long to wrap goes
// as typed, which the API matches case-sensitively.
export function searchQuery(text: string): string{
	const t = text.trim();
	return t && t.length + 2 <= MAX_QUERY ? `%${t}%` : t;
}

// A page (from 1) of the players the search matches, or the page holding player, in the order asked (the API's
// own, by default); null when player isn't listed.
export async function fetchRatings({page = 1, perPage = 100, search = '', player, sort, order}: {
	page?: number; perPage?: number; search?: string; player?: string; sort?: Sort; order?: Order;
}): Promise<RatingsList | null>{
	const params = new URLSearchParams({limit: String(perPage), page: String(page - 1)});
	const q = searchQuery(search);
	if(q){params.set('q', q);}
	if(player){params.set('around', player);}
	if(sort){params.set('sort', sort);}
	if(order){params.set('order', order);}
	const response = await fetch(`${apiUrl()}/v1/ratings?${params}`);
	if(player && response.status === 404){return null;}
	if(!response.ok){throw new Error(`Ratings request failed: ${response.status}`);}
	return response.json();
}
