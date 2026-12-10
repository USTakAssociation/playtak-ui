// MIT Icon https://www.svgrepo.com/svg/343672/fullscreen-exit
const fullscreenIcon = `<svg class="navicon-20" viewBox="0 0 32 32" fill="none" stroke="currentcolor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="M4 12 L12 12 12 4 M20 4 L20 12 28 12 M4 20 L12 20 12 28 M28 20 L20 20 20 28" fill="none"/></svg>`;
//  MLP Icon https://www.svgrepo.com/svg/503004/close

// Evaluated at load rather than inside init(): prefers2DBoard() reads ismobile
// from $(document).ready, which runs before init() does. Leaving it unset until
// init() would make the two prefers2DBoard() call sites disagree.
let ismobile = isMobileUserAgent();
let isidevice = false;
let fixedcamera = false;
let clickthrough = true;
let hovertext = true;
let pixelratio = 1;
let rendererdone = false;
let clearcolor = parseInt(boardDefaults.backgroundColor.replace("#", "0x"));

let settingscounter = 0;
let is2DBoard = false;
let fson = false;

// Which board to show. An explicit choice always wins; only users who have never
// picked a side fall through to the mobile default. The default is deliberately
// not persisted, so it never silently locks a mode in.
function prefers2DBoard() {
	return playtakSettings.get("board2D") ?? ismobile;
}

function alert(type, msg) {
	$("#alert-text").text(msg);
	const $alert = $("#alert");
	$alert.removeClass("alert-success alert-info alert-warning alert-danger");

	$alert.addClass("alert-" + type);
	$alert.removeAttr("style");
	$alert.stop(true, true);
	$alert.fadeTo(7000, 500).slideUp(500, function () {
		$alert.css("display", "none");
	});
}

function togglefs() {
	if (fson) {
		document.exitFullscreen();
	} else {
		document.documentElement.requestFullscreen();
	}
	fson = !fson;
}

function init() {
	// ismobile is already set at load; isidevice stays here because it attaches
	// gesture handlers to document.body.
	const ua = navigator.userAgent.toLowerCase();
	if (
		ua.indexOf("iphone") > -1 ||
		ua.indexOf("ipod") > -1 ||
		ua.indexOf("ipad") > -1
	) {
		isidevice = true;
		document.body.ongesturestart =
			document.body.ongesturechange =
			document.body.ongestureend =
				function (ev) {
					ev.preventDefault();
				};
	}

	if (ismobile && !isidevice) {
		let fsbutton = document.createElement("button");
		let li = document.createElement("li");
		fsbutton.title = "Toggle Fullscreen";
		fsbutton.className = "navitem";
		fsbutton.innerHTML = fullscreenIcon;
		fsbutton.onclick = togglefs;
		li.appendChild(fsbutton);
		document.getElementById("main-nav").appendChild(li);
	}
	clearStoredNotation();
	loadInterfaceSettings();
	const ninjaElement = document.getElementById("ninja");
	// Show game header (turn indicator, player names, clocks) defaults to true,
	// but honor the user's saved preference when loading the iframe.
	const showHeader = playtakSettings.get('ninjaHeader');
	const ninjaParams =
		"&moveNumber=false&unplayedPieces=true&disableStoneCycling=true&showBoardPrefsBtn=false&disableNavigation=true&disablePTN=true&disableText=true&flatCounts=false&turnIndicator=" +
		showHeader +
		"&gameTimer=" +
		showHeader +
		"&showHeader=false&showEval=false&showRoads=false&stackCounts=false&notifyGame=false";
	if (
		window.location.host.indexOf("localhost") > -1 ||
		window.location.host.indexOf("127.0.0.1") > -1 ||
		window.location.host.indexOf("192.168.") == 0 ||
		window.location.host.indexOf("beta.playtak.com") > -1
	) {
		ninjaElement.src = "https://next.ptn.ninja/" + ninjaParams;
	} else {
		ninjaElement.src = "https://ptn.ninja/" + ninjaParams;
	}
	// three.js needs WebGL2; without it (iOS 14 and older, blocklisted GPUs) fall back to the 2D board
	if (prefers2DBoard() || !document.createElement("canvas").getContext("webgl2")) {
		document.getElementById("ninja-wrapper").style.display = "block";
		is2DBoard = true;
		init2DBoard();
	} else {
		loadCustomPieceStyles();
		load3DSettings();
		init3DBoard();
	}
	updateBoardModeButtons();
	storeNotation();
}

function adjustsidemenu(notation, chat) {
	const vertical = window.screen.width < window.screen.height;
	const notationstore = vertical ? "notationShownTall" : "notationShownWide";
	const chatstore = vertical ? "chatShownTall" : "chatShownWide";
	const asState = (shown) => (shown === null ? undefined : shown ? "show" : "hide");

	let notationstate = asState(playtakSettings.get(notationstore));
	if (notation == "show") {
		notationstate = "show";
	} else if (notation == "hide") {
		notationstate = "hide";
	} else if (notation == "toggle") {
		notationstate = notationstate == "show" ? "hide" : "show";
	} else {
		if (!(notationstate == "show" || notationstate == "hide")) {
			notationstate = window.innerWidth < 600 ? "hide" : "show";
		}
	}
	// saved only when chosen, so a window never set follows its width
	if (notation) {
		playtakSettings.set(notationstore, notationstate == "show");
	}
	const rmenu = document.getElementById("rmenu");
	// check is the rmenu has the hidden attribute
	const rmenuHidden = rmenu.hasAttribute("hidden");
	if (typeof rmenuHidden !== "undefined" && rmenuHidden !== false) {
		if (notationstate == "show") {
			document.getElementById("notation-arrow").classList.add("rotate-arrow");
			document.getElementById("notation-toggle-text").style.left = "200px";
			rmenu.removeAttribute("hidden");
			adjustBoardWidth();
		}
	} else if (notationstate == "hide") {
		rmenu.setAttribute("hidden", "true");
		document.getElementById("notation-arrow").classList.remove("rotate-arrow");
		document.getElementById("notation-toggle-text").style.left = "0px";
		adjustBoardWidth();
	}

	let chatstate = asState(playtakSettings.get(chatstore));
	if (chat == "show") {
		chatstate = "show";
	} else if (chat == "hide") {
		chatstate = "hide";
	} else if (chat == "toggle") {
		chatstate = chatstate == "show" ? "hide" : "show";
	} else {
		if (!(chatstate == "show" || chatstate == "hide")) {
			chatstate = window.innerWidth < 600 ? "hide" : "show";
		}
	}
	// saved only when chosen, so a window never set follows its width
	if (chat) {
		playtakSettings.set(chatstore, chatstate == "show");
	}
	const cmenu = document.getElementById("cmenu");
	const cmenuHidden = cmenu.hasAttribute("hidden");
	if (typeof cmenuHidden !== "undefined" && cmenuHidden !== false) {
		if (chatstate == "show") {
			document.getElementById("chat-toggle-button").style.right =
				chathandler.chat_width + 12 + "px";
			document.getElementById("chat-arrow").classList.remove("rotate-arrow");
			cmenu.removeAttribute("hidden");
			adjustBoardWidth();
		}
	} else if (chatstate == "hide") {
		document.getElementById("chat-toggle-button").style.right = "0px";
		document.getElementById("chat-arrow").classList.add("rotate-arrow");
		cmenu.setAttribute("hidden", "true");
		adjustBoardWidth();
	}
}

let settingsToggle = false;
function toggleSettingsDrawer() {
	const settings = document.getElementById("settings-drawer");
	if (!settingsToggle) {
		settings.removeAttribute("hidden");
		settingsToggle = true;
	} else {
		settings.setAttribute("hidden", "true");
		settingsToggle = false;
	}
	adjustBoardWidth();
}

let menuToggle = false;
function toggleMobileMenu() {
	const header = document.getElementById("header");
	if (!menuToggle) {
		header.style.height = "auto";
		hideElement("mobile-open");
		showElement("mobile-close", "block");
		menuToggle = true;
	} else {
		header.style.height = "36px";
		hideElement("mobile-close");
		showElement("mobile-open", "block");
		menuToggle = false;
	}
}

function closeMobileMenu() {
	if (!menuToggle) {
		return;
	}
	const header = document.getElementById("header");
	header.style.height = "36px";
	hideElement("mobile-close");
	showElement("mobile-open", "block");
	menuToggle = false;
	generateCamera();
}

function getHeader(key, val) {
	return "[" + key + ' "' + val + '"]\r\n';
}

function openGameOverModal() {
	showDialog("gameoveralert");
}

function copyGameIdToClipboard() {
	const gameId = gameData.id || "";
	navigator.clipboard.writeText(gameId).then(
		() => {
			alert("success", "Copied Game ID: " + gameId);
		},
		() => {
			alert("danger", "Unable to copy Game ID!");
		},
	);
}

function getNotation(id) {
	const p1 = $(".player1-name:first").html();
	const p2 = $(".player2-name:first").html();
	const date = new Date();

	if (id) {
		const dt =
			date.getFullYear() +
			"." +
			(date.getMonth() + 1) +
			"." +
			date.getDate() +
			" " +
			date.getHours() +
			"." +
			getZero(date.getMinutes());
		$(`#${id || "download_notation"}`).attr(
			"download",
			p1 + " vs " + p2 + " " + dt + ".ptn",
		);
	}

	let res = "";
	res += getHeader("Site", "PlayTak.com");
	res += getHeader(
		"Date",
		date.getFullYear() + "." + (date.getMonth() + 1) + "." + date.getDate(),
	);
	res += getHeader("Player1", p1);
	res += getHeader("Player2", p2);
	res += getHeader("Size", gameData.size);
	res += getHeader("Komi", gameData.komi / 2);
	res += getHeader("Flats", gameData.pieces);
	res += getHeader("Caps", gameData.capstones);
	// Opening variant (PTN Ninja tag). Omitted for the default "swap".
	if (gameData.opening && gameData.opening !== "swap") {
		res += getHeader("Opening", gameData.opening);
	}
	res += getHeader("Result", gameData.result);
	res += "\r\n";

	$("#moveslist tr").each(function () {
		let line = "";
		$("td", this).each(function () {
			const val = $(this).text();
			if (line && val) {
				line += " ";
			}
			line += val;
		});
		res += line + "\r\n";
	});

	return res;
}

function downloadNotation(id) {
	$(`#${id}`).attr(
		"href",
		"data:text/plain;charset=utf-8," + encodeURIComponent(getNotation(id)),
	);
}

function copyNotationToClipboard() {
	const ptn = getNotation();
	navigator.clipboard.writeText(ptn).then(
		() => {
			alert("success", "Copied PTN!");
		},
		() => {
			alert("danger", "Unable to copy!");
		},
	);
}

function openInPtnNinja() {
	const link = "https://ptn.ninja/" + encodeURIComponent(getNotation());
	window.open(link, "_blank");
}

function copyNotationLink() {
	const link =
		"https://www.playtak.com/?load=" + encodeURIComponent(getNotation());

	navigator.clipboard.writeText(link).then(
		() => {
			alert("success", "Copied PTN Link!");
		},
		() => {
			alert("danger", "Unable to copy!");
		},
	);
}

function undoButton() {
	if (gameData.is_scratch) {
		undoMove();
	} else {
		server.undo();
	}
}

function fastrewind() {
	firstMove();
}

function stepback() {
	previousMove();
}

function stepforward() {
	nextMove();
}

function fastforward() {
	lastMove();
}

function resetToLoginState() {
	// header reset
	hideElement("playerinfo");
	showElement("login-button", "block");
	hideElement("logout-button");
	// Landing page reset
	hideElement("sign-up");
	hideElement("landing-login");
	hideElement("forgot-password");
	hideElement("play-button");
	hideElement("close-events");
	showElement("hero-actions");
	showElement("signup-button");
	showElement("landing-login-button");
	showElement("action-links");
}

function setLoggedInState() {
	// header
	hideElement("login-button");
	showElement("logout-button", "block");
	showElement("playerinfo");

	//Landing
	hideElement("signup-button");
	hideElement("landing-login-button");
	hideElement("action-links");
	hideElement("landing-login");
	showElement("play-button");
	showElement("hero-actions");
	showElement("close-events");
}

function showEvents() {
	showElement("landing");
	const element = document.getElementById("events");
	element.scrollIntoView();
}

function hideElement(element) {
	document.getElementById(element).style.display = "none";
}

function showElement(element, type) {
	document.getElementById(element).style.display = type || "flex";
}

// Landing functions
async function fetchEvents() {
	showElement("loading-events");
	try {
		let path = "/events";
		let url = "https://api." + window.location.host;
		if (
			window.location.host.indexOf("localhost") > -1 ||
			window.location.host.indexOf("127.0.0.1") > -1 ||
			window.location.host.indexOf("192.168.") == 0
		) {
			url = "http://localhost:3004";
		}
		const results = await fetch(url + path, {
			method: "GET",
		});
		// An error response is still JSON, so parsing it succeeds and the failure
		// only surfaced once createEventTable read .categories off it. The events
		// list comes from a Google Sheet the API reaches with a credential that
		// contributors do not have, so a local API answers 500 as a matter of
		// course — check the response here and report it once, rather than as a
		// TypeError from the middle of rendering.
		if (!results.ok) {
			throw new Error(
				`Events request failed: ${results.status} ${results.statusText}`,
			);
		}
		const data = await results.json();
		if (!data || !Array.isArray(data.categories) || !Array.isArray(data.data)) {
			throw new Error("Events response is missing its categories/data lists");
		}
		createEventTable(data);
		hideElement("loading-events");
	} catch (error) {
		hideElement("loading-events");
		console.error(error);
	}
}

function createEventTable(data) {
	const filterButtons = document.getElementById("filter-buttons");
	filterButtons.classList = "flex gap--8 flex-wrap";
	// create the category buttons
	for (let i = 0; i < data.categories.length; i++) {
		const categoryClean = data.categories[i].toLowerCase().replace(" ", "-");
		const filterButton = document.createElement("button");
		filterButton.innerHTML = data.categories[i];
		filterButton.id = `filter-${categoryClean}`;
		filterButton.classList = "btn btn-pill btn--secondary";
		if (categoryClean === "all") {
			filterButton.classList = "btn btn-pill btn-primary";
		}
		filterButton.onclick = () => filterTable(categoryClean);
		filterButtons.appendChild(filterButton);
	}

	const table = document.getElementById("event-data");
	for (let i = 0; i < data.data.length; i++) {
		const el = data.data[i];
		const tr = table.insertRow(-1);
		tr.id = el.category.toLowerCase().replace(" ", "-");
		const name = tr.insertCell(-1);
		name.innerHTML = `<b>${el.name}</b>`;
		const dates = tr.insertCell(-1);
		const range =
			!el.start_date && !el.end_date
				? "TBD"
				: el.start_date && el.end_date
					? `${el.start_date} - ${el.end_date}`
					: `${el.start_date || el.end_date}`;
		dates.innerHTML = range;
		const details = tr.insertCell(-1);
		details.innerHTML = el.details
			? `<a href="${el.details}" target="_blank">Details</a>`
			: "";
		el.registration
			? (details.innerHTML += ` | <a href="${el.registration}" target="_blank">Registration</a> `)
			: "";
		el.standings
			? (details.innerHTML += ` | <a href="${el.standings}" target="_blank">Standings</a> `)
			: "";
	}
}

function filterTable(category) {
	const table = document.getElementById("event-data");
	const trs = table.childNodes;
	const filterAll = document.getElementById("filter-all");
	// loop through button and reset classes
	const filterButtons = document.getElementById("filter-buttons");
	filterButtons.childNodes.forEach((el) => {
		el.classList = "btn btn-pill btn-secondary";
	});
	// reset styles for all filter
	if (category === "all") {
		filterAll.classList = "btn btn-pill btn-primary";
		trs.forEach((el) => {
			el.style.display = "";
		});
		return;
	}
	// set active button style
	const button = document.getElementById(`filter-${category}`);
	button.classList = "btn btn-pill btn-primary";
	filterAll.classList = "btn btn-pill btn-secondary";

	// loop through rows and set display style
	trs.forEach((element) => {
		element.style.display = element.id === category ? "" : "none";
	});
}

$(document).ready(function () {
	if (prefers2DBoard()) {
		is2DBoard = true;
	}
	if (!playtakSettings.get('sound')) {
		turnsoundoff();
	}
	chathandler.init();
	if (localStorage.getItem("keeploggedin") === "true" && !is2DBoard) {
		server.connect();
	} else if (!is2DBoard) {
		server.connect();
	}
	if (
		localStorage.getItem("usr") &&
		playtakSettings.get('hideLanding')
	) {
		hideElement("landing");
	}
	if (localStorage.getItem("isLoggedIn")) {
		hideElement("signup-button");
		hideElement("landing-login-button");
		hideElement("action-links");
		showElement("play-button");
	}
	// opt-in Bootstrap popovers (e.g. the increment-scaling help in the create-game form)
	refreshPopovers();
	// get current game settings
	fetchEvents();
	init();
});
