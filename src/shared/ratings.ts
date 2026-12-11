// A player's rating from the API: 0 for a guest, no name or no rating, null when it cannot be had.

function ratingsUrl(name: string){
	const {hostname, host}= window.location;
	if(hostname === 'localhost' || hostname === '127.0.0.1'){return `http://${hostname}:9998/v1/ratings/${name}`;}
	if(host.includes('beta')){return `https://api.beta.playtak.com/v1/ratings/${name}`;}
	return `https://api.playtak.com/v1/ratings/${name}`;
}

export async function fetchRating(name: string | null): Promise<number | null>{
	if(!name || name.startsWith('Guest')){return 0;}
	try{
		const response = await fetch(ratingsUrl(name));
		if(!response.ok){throw new Error(`Response status: ${response.status}`);}
		const json = await response.json();
		return json.rating ? Math.floor(json.rating) : 0;
	}
	catch(error){
		console.error((error as Error).message);
		return null;
	}
}
