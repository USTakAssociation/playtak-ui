// A player's rating from the API: 0 for a guest or no rating, null on failure.
import {apiUrl}from './api.ts';

export async function fetchRating(name: string | null): Promise<number | null>{
	if(!name || name.startsWith('Guest')){return 0;}
	try{
		const response = await fetch(`${apiUrl()}/v1/ratings/${encodeURIComponent(name)}`);
		if(!response.ok){throw new Error(`Response status: ${response.status}`);}
		const json = await response.json();
		return json.rating ? Math.floor(json.rating) : 0;
	}
	catch(error){
		console.error((error as Error).message);
		return null;
	}
}
