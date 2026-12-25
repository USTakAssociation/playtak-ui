// The history, ratings and events API: port 9998 of a local or LAN server in development, else api. in
// front of this site's domain (api.playtak.com, api.beta.playtak.com).
export function apiUrl(location: {host: string; hostname: string} = window.location): string{
	const {hostname, host} = location;
	if(hostname === 'localhost' || hostname === '127.0.0.1' || hostname.startsWith('192.168.')){return `http://${hostname}:9998`;}
	return `https://api.${host.replace(/^www\./, '')}`;
}
