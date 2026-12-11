// Load-time checks: how long a first visit takes on a phone over slow connections.
//
//   node tests/perf/measure.js                     measure ./dist (run `pnpm build` first)
//   node tests/perf/measure.js --dir public        measure another folder of static files
//   node tests/perf/measure.js --url https://playtak.com   measure a live site
//   node tests/perf/measure.js --base <dir>        also measure <dir> and fail if ./dist is more than 10% slower
//   node tests/perf/measure.js --bytes --base <dir>   CI's check: no throttling, one run, compares the bytes
//                                                      each route downloads instead of times (seconds, not minutes)
//   --profiles slow-4g,slow-3g   --runs 5   --json results.json
//   --parallel 4                                   pages loading at once (default 1). Each run's page and its
//                                                  base load side by side, so sharing the CPU slows both alike
//
// Two routes, as in the modernization plan:
//   landing  time until the landing page's scripts have run (DOMContentLoaded), logged out
//   board    time until the last board, piece and table image has arrived, for a logged-in
//            player who turned the landing page off and goes straight to the board
// Bytes count our own files (same origin) that started downloading before that moment. On a slow
// connection those bytes set the time, and unlike times they are the same on every run.
import {chromium}from '@playwright/test';
import {createServer}from 'node:http';
import {readFile, writeFile}from 'node:fs/promises';
import {gzipSync}from 'node:zlib';
import path from 'node:path';

// Throughput in kbit/s, round-trip time in ms (WebPageTest's profiles of the same names)
const PROFILES = {
	'slow-4g': {down: 1600, up: 750, rtt: 150},
	'3g-good': {down: 1600, up: 768, rtt: 300},
	'slow-3g': {down: 400, up: 400, rtt: 400}
};
const ROUTES = ['landing', 'board'];
const BOARD_IMAGES = /\/images\/(board|pieces)\/|\/images\/wooden_table/;
const TOLERANCE = 1.10;

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
	'.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.glb': 'model/gltf-binary'};

function args(){
	const out = {dir: 'dist', runs: 5, parallel: 1, profiles: Object.keys(PROFILES)};
	const a = process.argv.slice(2);
	if(a.includes('--bytes')){
		a.splice(a.indexOf('--bytes'), 1);
		Object.assign(out, {bytes: true, runs: 1, profiles: ['unthrottled']});
	}
	for(let i = 0; i < a.length; i += 2){
		const key = a[i].replace(/^--/, ''), value = a[i + 1];
		if(value === undefined){throw new Error(`--${key} needs a value`);}
		out[key] = key === 'runs' || key === 'parallel' ? Number(value) : key === 'profiles' ? value.split(',') : value;
	}
	if(!(out.parallel >= 1)){throw new Error('--parallel needs a number from 1 up');}
	// the bytes are those asked for before the page is ready, which comes later when pages share the CPU
	if(out.bytes && out.parallel > 1){throw new Error('--bytes measures one page at a time; leave out --parallel');}
	for(const p of out.profiles){if(!PROFILES[p] && !out.bytes){throw new Error(`unknown profile ${p}; use ${Object.keys(PROFILES).join(', ')}`);}}
	return out;
}

// Serves a folder the way playtak.com does: text compressed, everything re-checked on every visit.
function serve(dir){
	const root = path.resolve(dir);
	const server = createServer(async(req, res) => {
		let file = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
		if(!file.startsWith(root)){res.writeHead(403).end(); return;}
		if(file.endsWith('/')){file += 'index.html';}
		try{
			let body = await readFile(file);
			const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
			const headers = {'content-type': type, 'cache-control': 'no-cache'};
			if(/^(text|application\/json|image\/svg)/.test(type)){body = gzipSync(body); headers['content-encoding'] = 'gzip';}
			res.writeHead(200, headers).end(body);
		}catch{
			res.writeHead(404).end();
		}
	});
	return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({server, url: `http://127.0.0.1:${server.address().port}/`})));
}

async function measure(browser, url, route, profile){
	const context = await browser.newContext({viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true});
	if(route === 'board'){
		await context.addInitScript(() => {localStorage.setItem('usr', 'perf'); localStorage.setItem('disable-landing', 'true');});
	}
	const page = await context.newPage();
	const cdp = await context.newCDPSession(page);
	const p = PROFILES[profile];
	if(p){
		await cdp.send('Network.enable');
		await cdp.send('Network.emulateNetworkConditions', {offline: false, latency: p.rtt, downloadThroughput: p.down * 125, uploadThroughput: p.up * 125});
		await cdp.send('Emulation.setCPUThrottlingRate', {rate: 4});
	}
	// the game server is not part of what we measure
	await page.routeWebSocket(/.*/, () => {});
	// textures can still be on their way after the load event, so track them until they have all arrived.
	// Not networkidle: on some connections the page always has a request in flight, so it never fires.
	const images = {seen: 0, pending: 0, changed: Date.now()};
	const isImage = (req) => BOARD_IMAGES.test(req.url());
	page.on('request', (req) => {if(isImage(req)){images.seen++; images.pending++; images.changed = Date.now();}});
	const done = (req) => {if(isImage(req)){images.pending--; images.changed = Date.now();}};
	page.on('requestfinished', done);
	page.on('requestfailed', done);
	await page.goto(url, {waitUntil: route === 'landing' ? 'domcontentloaded' : 'load', timeout: 600_000});
	if(route === 'board'){
		const deadline = Date.now() + 600_000;
		// settled: every board image has arrived and no new one has been asked for in 2 s
		while(!(images.seen && !images.pending && Date.now() - images.changed > 2000)){
			if(Date.now() > deadline){throw new Error(`board on ${profile}: images still loading after 10 minutes at ${url}`);}
			await page.waitForTimeout(250);
		}
	}
	const result = await page.evaluate(([route, pattern]) => {
		const nav = performance.getEntriesByType('navigation')[0];
		const resources = performance.getEntriesByType('resource');
		let ms = nav.domContentLoadedEventEnd;
		if(route === 'board'){
			const images = resources.filter((e) => new RegExp(pattern).test(e.name));
			ms = images.length ? Math.max(...images.map((e) => e.responseEnd)) : NaN;
		}
		// cross-origin entries report no size, so this is our own files only
		const own = resources.filter((e) => e.name.startsWith(location.origin) && e.startTime < ms);
		return {ms, bytes: nav.transferSize + own.reduce((sum, e) => sum + e.transferSize, 0), requests: own.length + 1};
	}, [route, BOARD_IMAGES.source]);
	await context.close();
	if(!Number.isFinite(result.ms)){throw new Error(`${route} on ${profile}: nothing to measure at ${url}`);}
	return result;
}

// fn over every item, at most size at once, the results in the items' order
async function pool(items, size, fn){
	const out = [];
	let next = 0;
	await Promise.all(Array.from({length: Math.min(size, items.length)}, async() => {
		while(next < items.length){
			const i = next++;
			out[i] = await fn(items[i]);
		}
	}));
	return out;
}

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const s = (ms) => (ms / 1000).toFixed(1) + ' s';
const kb = (b) => Math.round(b / 1024) + ' KB';
const metric = opts => opts.bytes ? 'bytes' : 'ms';

const opts = args();
const targets = [];
const servers = [];
if(opts.url){
	targets.push({name: opts.url, url: opts.url});
}else{
	const t = await serve(opts.dir); servers.push(t.server); targets.push({name: opts.dir, url: t.url});
}
if(opts.base){
	const t = await serve(opts.base); servers.push(t.server); targets.push({name: 'base ' + opts.base, url: t.url});
}

const browser = await chromium.launch();
const results = [];
try{
	for(const profile of opts.profiles){
		for(const route of ROUTES){
			// alternate between targets so drift on the machine hits both alike
			const jobs = Array.from({length: opts.runs}, () => targets.map((_, t) => t)).flat();
			const measured = await pool(jobs, opts.parallel, (t) => measure(browser, targets[t].url, route, profile));
			const times = targets.map((_, t) => measured.filter((_, i) => jobs[i] === t));
			const m = metric(opts), show = opts.bytes ? kb : s;
			const row = {profile, route, value: mean(times[0].map((r) => r[m])), runs: times[0]};
			if(opts.base){row.base = mean(times[1].map((r) => r[m])); row.baseRuns = times[1];}
			results.push(row);
			console.log(`${profile.padEnd(8)} ${route.padEnd(8)} ${show(row.value).padStart(8)}` + (opts.base ? `   base ${show(row.base).padStart(8)}   ${((row.value / row.base - 1) * 100).toFixed(1)}%` : ''));
		}
	}
}finally{
	await browser.close();
	servers.forEach((srv) => srv.close());
}

if(opts.json){await writeFile(opts.json, JSON.stringify({target: targets[0].name, base: opts.base, metric: metric(opts), results}, null, '\t'));}
const slower = results.filter((r) => r.base && r.value > r.base * TOLERANCE);
if(slower.length){
	console.error(`\nMore than ${Math.round((TOLERANCE - 1) * 100)}% ${opts.bytes ? 'bigger' : 'slower'} than the base: ${slower.map((r) => `${r.route} on ${r.profile}`).join(', ')}`);
	process.exit(1);
}
