import {test, expect}from '@playwright/test';

// The page talks to a fake game server here, so nothing reaches playtak.com.
async function openPage(page){
	const conns = [];
	await page.route('http://localhost:3004/**', async route => {
		await new Promise(resolve => setTimeout(resolve, 400));
		await route.fulfill({json: {rating: 1500}, headers: {'access-control-allow-origin': '*'}});
	});
	await page.routeWebSocket('ws://localhost:9999/ws', ws => {
		const conn = {
			logins: [],
			silent: false,
			say: text => ws.send(Buffer.from(text + '\n')),
			drop: () => ws.close({code: 1001})
		};
		conns.push(conn);
		ws.onMessage(data => {
			const message = data.toString().trim();
			if(message.startsWith('Login')){conn.logins.push(message);}
			if(conn.silent){return;}
			if(message.startsWith('Login Guest')){conn.say('Welcome Guest7!');}
			else if(message.startsWith('Login ')){conn.say('Welcome ' + message.split(' ')[1] + '!');}
			else{conn.say('OK');}
		});
		conn.say('Welcome!');
		conn.say('Login or Register');
	});
	await page.goto('/');
	await page.waitForFunction(() => server.connection && server.connection.readyState === 1);
	await page.waitForTimeout(500);
	return conns;
}

async function loginAsGuest(page){
	await page.evaluate(() => server.guestlogin());
	await page.waitForFunction(() => server.loggedin);
}

test('a guest is logged back in after a dropped connection', async({page}) => {
	const conns = await openPage(page);
	await loginAsGuest(page);
	conns[0].drop();
	await expect.poll(() => conns.length, {timeout: 10000}).toBe(2);
	await page.waitForFunction(() => server.loggedin);
	expect(conns[1].logins).toEqual(conns[0].logins);
});

test('a player without "Keep me logged in" reconnects and can create a seek again', async({page}) => {
	const conns = await openPage(page);
	await page.evaluate(() => {
		$('#login-username').val('Tester');
		$('#login-pwd').val('password');
		server.login();
	});
	await page.waitForFunction(() => server.loggedin);
	await page.evaluate(() => {server.newSeek = true;});
	conns[0].drop();
	await expect.poll(() => conns.length, {timeout: 10000}).toBe(2);
	await page.waitForFunction(() => server.loggedin);
	expect(await page.evaluate(() => server.newSeek)).toBe(false);
});

test('logging out does not reconnect', async({page}) => {
	const conns = await openPage(page);
	await loginAsGuest(page);
	await page.evaluate(() => server.logout());
	await page.waitForTimeout(7000);
	expect(conns.length).toBe(1);
});

test('a connection that stops answering is replaced', async({page}) => {
	test.setTimeout(60000);
	const conns = await openPage(page);
	await loginAsGuest(page);
	conns[0].silent = true;
	await expect.poll(() => conns.length, {timeout: 40000}).toBe(2);
	await page.waitForFunction(() => server.loggedin);
});

test('seeks and games removed while their ratings load do not stay listed', async({page}) => {
	const conns = await openPage(page);
	await loginAsGuest(page);
	conns[0].say('Seek new 5 Gone 5 900 20 0 A 0 21 1 0 0 0 0 0 0 0');
	conns[0].say('Seek new 6 Stays 5 900 20 0 A 0 21 1 0 0 0 0 0 0 0');
	conns[0].say('Seek remove 5 Gone');
	conns[0].say('GameList Add 8 Anna Bert 5 900 20 0 0 21 1 0 0 0 0 0');
	conns[0].say('GameList Add 9 Cleo Dora 5 900 20 0 0 21 1 0 0 0 0 0');
	conns[0].say('GameList Remove 8 Anna Bert');
	await page.waitForTimeout(2000);
	await expect(page.locator('.seek5')).toHaveCount(0);
	await expect(page.locator('.seek6')).toHaveCount(1);
	await expect(page.locator('tr.game8')).toHaveCount(0);
	await expect(page.locator('tr.game9')).toHaveCount(1);
	await expect(page.locator('#gamecount')).toHaveText('1');
});
