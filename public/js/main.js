// Evaluated at load rather than inside init(): prefers2DBoard() reads ismobile
// from the start-up below, which runs before init() does. Leaving it unset until
// init() would make the two prefers2DBoard() call sites disagree.
let ismobile = isMobileUserAgent();
let isidevice = false;
let fixedcamera = false;
let clickthrough = true;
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

	clearStoredNotation();
	applyClearColor();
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

function getHeader(key, val) {
	return "[" + key + ' "' + val + '"]\r\n';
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
	const {white: p1, black: p2} = playtakGame.names;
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
		document.getElementById(id)?.setAttribute(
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

	res += playtakGame.ptnMoves();

	return res;
}

function downloadNotation(id) {
	document.getElementById(id)?.setAttribute(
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

function hideElement(element) {
	document.getElementById(element).style.display = "none";
}

function showElement(element, type) {
	document.getElementById(element).style.display = type || "flex";
}

// start-up, once every script has run, as jQuery's ready did
setTimeout(function () {
	if (prefers2DBoard()) {
		is2DBoard = true;
	}
	chathandler.init();
	// the 2D board connects once PTN Ninja is ready (2d-board.js)
	if (!is2DBoard) {
		server.connect();
	}
	init();
});
