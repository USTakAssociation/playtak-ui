/**
 * Plays a recorded server session (tests/fixtures/sessions.json) into a client
 * and reads back what it made of it: game state, lists, chat, the board and the
 * lines it sent. Used by sessions.e2e.js and by tests/fixtures/snapshot-sessions.ts,
 * which records the expected results from an older build.
 */

// state that depends on the clock or on random tokens, not on the session
const SNAPSHOT = `(() => {
	const game = {...gameData};
	delete game.awaiting_reconnect;
	// Vue's placeholder comments and scoped-style attributes are not content
	const html = (id) => document.getElementById(id)?.innerHTML.replace(/<!--[^]*?-->| data-v-\\w+=""/g, '') ?? null;
	return {
		gameData: game,
		myname: server.myname,
		loggedin: server.loggedin,
		plies: boardProbe.positions().length,
		position: boardProbe.positions().at(-1) ?? null,
		title: document.title,
		alert: document.getElementById('alert-text')?.textContent ?? null,
		names: [document.querySelector('.player__name--white')?.textContent ?? '', document.querySelector('.player__name--black')?.textContent ?? ''],
		panel: panel(),
		moves: [...document.querySelectorAll('#moveslist tr')].map((tr) => [...tr.cells].map((td) => td.textContent + (td.querySelector('.move-list__move--current') ? '*' : '')).join(' | ')),
		undo: document.getElementById('undo')?.getAttribute('class') ?? undefined,
		draw: document.getElementById('draw')?.getAttribute('class') ?? undefined,
		chat: chat(),
		lists: Object.fromEntries(['seeklist', 'seeklistbot', 'gamelist', 'online-list'].map((id) => [id, rows(id)])),
		html: Object.fromEntries(['gamecount', 'seekcount', 'seekcountbot', 'onlineplayersbadge', 'gameoveralert-text'].map((id) => [id, html(id)]))
	};
	// the game panel as it reads: each player's box (whether it is to move, its color, the name), then
	// the rules shown and their tooltips; not the clocks, which depend on when the snapshot is taken
	function panel(){
		const tip = (el) => el.getAttribute('data-original-title') || el.getAttribute('title') || '';
		const box = (who) => [
			document.getElementById('player-' + who).classList.contains('player--to-move') ? 'to move' : '',
			document.getElementById('player-' + who + '-img').getAttribute('class'),
			document.getElementById('player-' + who + '-name').getAttribute('class'),
			document.getElementById('player-' + who + '-time').getAttribute('class'),
			document.getElementById('player-' + who + '-name').textContent
		].join(' / ');
		const shown = [...document.querySelectorAll('#variablerules > *')].filter((el) => getComputedStyle(el).display !== 'none');
		return {top: box('opp'), bottom: box('me'), rules: shown.map((el) => [el.textContent.trim(), tip(el)].filter(Boolean).join(' | '))};
	}
	// a table as it reads, not its markup: each row's classes, then each cell's text and its tooltip
	function rows(id){
		const tip = (el) => el.getAttribute('data-original-title') || el.getAttribute('title') || '';
		const text = (el) => el.textContent.replace(/\\s+/g, ' ').trim();
		return [...document.querySelectorAll('#' + id + ' > tr')].map((tr) => [
			tr.className,
			...[...tr.children].map((td) => [text(td), tip(td), ...[...td.querySelectorAll('[title], [data-original-title]')].map(tip)].filter(Boolean).join(' | '))
		]);
	}
	// chat as it reads, not its markup: the rooms in order, then each room's lines,
	// a message being its name and its rendered text
	function chat(){
		const rooms = [...document.querySelectorAll('#roomslist .chat__room')].map((h) => ({
			name: h.textContent.trim(),
			selected: h.classList.contains('chat__room--selected'),
			unread: h.classList.contains('chat__room--unread'),
			closable: Boolean(h.querySelector('.chat__close'))
		}));
		const bodies = [...document.querySelectorAll('#room_divs .chat__body')].map((b) => {
			const lines = [];
			for(const node of b.childNodes){
				const cls = node.classList;
				if(node.nodeType === Node.COMMENT_NODE || node.nodeName === 'BR'){continue;}
				if(cls?.contains('chat__time')){lines.push('time ' + node.textContent + (node.hidden ? ' (hidden)' : ''));}
				else if(cls?.contains('chat__move')){lines.push('move ' + node.textContent);}
				else if(cls?.contains('chat__separator')){lines.push('----');}
				else if(cls?.contains('chat__name')){lines.push(node.textContent);}
				else{lines[lines.length - 1] += node.nodeType === Node.TEXT_NODE ? node.textContent : cls?.contains('chat__text') ? node.innerHTML : node.outerHTML;}
			}
			return {selected: b.classList.contains('chat__body--selected'), lines: lines.map((l) => l.replace(/\\s+/g, ' ').trim())};
		});
		return {rooms, bodies};
	}
})()`;

/**
 * @param {import('@playwright/test').Page} page
 * @param {string} url the client to load
 * @param {string[]} lines what the server sent, in order
 */
export async function replaySession(page, url, lines){
	const errors = [];
	const sent = [];
	let socket;
	page.on('pageerror', (e) => errors.push(e.message));
	// chat writes the time of day
	await page.clock.setFixedTime(new Date('2026-01-01T12:00:00'));
	// no PTN Ninja or analytics
	await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
	// A fixed rating per player, answered within the same task. The client adds a seek only once its
	// player's rating is in, so over a network a quick "Seek remove" can overtake it; here it cannot.
	await page.addInitScript(() => {
		const realFetch = window.fetch;
		window.fetch = (url, options) => {
			const name = /\/v1\/ratings\/([^/?]+)/.exec(String(url))?.[1];
			// headers and status too: the page's New Relic agent wraps fetch and reads them
			return name ? Promise.resolve({ok: true, status: 200, headers: new Headers({'content-type': 'application/json'}), json: async() => ({name, rating: 1000 + 100.5 * name.length})}) : realFetch(url, options);
		};
	});
	await page.routeWebSocket(/.*/, (ws) => {
		socket = ws;
		ws.onMessage((m) => sent.push(String(m).trim()));
	});
	await page.goto(url);
	// a function, not a string: the CSP forbids eval, which a string predicate needs once it polls
	await page.waitForFunction(() => typeof server === 'object' && typeof boardProbe === 'object');
	for(let i = 0; !socket; i++){
		if(i > 100){throw new Error('the client never opened a socket');}
		await page.waitForTimeout(50);
	}
	// what each line changed, so state that comes and goes (a seek, an undo request) is compared too
	const steps = [];
	let before = flatten(await page.evaluate(SNAPSHOT));
	for(const line of lines){
		// the client reads every message as a Blob, as the real server sends them
		socket.send(Buffer.from(line));
		// the client handles each message asynchronously; keep them in order
		await page.waitForTimeout(15);
		// a move lands on the board when its animation ends
		await page.evaluate(() => boardProbe.whenIdle());
		const after = flatten(await page.evaluate(SNAPSHOT));
		steps.push({line, ...Object.fromEntries(Object.entries(after).filter(([k, v]) => v !== before[k]))});
		before = after;
	}
	// moves animate and the game-over dialog waits for them
	await page.waitForTimeout(2500);
	return {steps, final: {...await page.evaluate(SNAPSHOT), sent: sent.filter((l) => l !== 'PING'), errors}};
}

// one JSON string per field, and per element for the html
function flatten({html, ...state}){
	return Object.fromEntries([
		...Object.entries(state).map(([k, v]) => [k, JSON.stringify(v)]),
		...Object.entries(html).map(([id, v]) => [`#${id}`, v])
	]);
}
