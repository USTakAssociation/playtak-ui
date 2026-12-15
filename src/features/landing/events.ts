// Upcoming events from the API (a Google Sheet behind it). Locally it returns 500: contributors lack the credential.
import {apiUrl}from '../../shared/api.ts';

export interface TakEvent{
	name: string;
	category: string;
	start_date?: string;
	end_date?: string;
	details?: string;
	registration?: string;
	standings?: string;
}

export interface Events{
	categories: string[];
	data: TakEvent[];
}

export async function fetchEvents(): Promise<Events>{
	const response = await fetch(`${apiUrl()}/events`);
	if(!response.ok){throw new Error(`Events request failed: ${response.status} ${response.statusText}`);}
	const events = await response.json();
	if(!Array.isArray(events?.categories) || !Array.isArray(events?.data)){
		throw new Error('Events response is missing its categories/data lists');
	}
	return events;
}

// a category as the filters match it: "Casual Event" is "casual-event"
export const categoryKey = (category: string) => category.toLowerCase().replace(' ', '-');

export function dates({start_date: start, end_date: end}: TakEvent){
	return start && end ? `${start} - ${end}` : start || end || 'TBD';
}

// only web links: the API's text goes into href, where a javascript: one would run when clicked
export function links(event: TakEvent): [string, string][]{
	const all: [string, string | undefined][] = [['Details', event.details], ['Registration', event.registration], ['Standings', event.standings]];
	return all.filter((link): link is [string, string] => /^https?:\/\//i.test(link[1] ?? ''));
}
