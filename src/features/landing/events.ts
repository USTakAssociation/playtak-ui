// The upcoming events, from the API: a Google Sheet behind it, which a local API cannot reach
// without a credential contributors do not have, so locally it answers 500 as a matter of course.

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

function apiUrl(){
	const host = window.location.host;
	const local = host.includes('localhost') || host.includes('127.0.0.1') || host.startsWith('192.168.');
	return local ? 'http://localhost:9998' : `https://api.${host}`;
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

export function links(event: TakEvent): [string, string][]{
	const all: [string, string | undefined][] = [['Details', event.details], ['Registration', event.registration], ['Standings', event.standings]];
	return all.filter((link): link is [string, string] => !!link[1]);
}
