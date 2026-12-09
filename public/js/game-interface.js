// this file contains all the global variables and functions for the play tak game interface
const BOARD_PADDING = 10;
const SOUND_OFFSET_BEFORE_ANIMATION_END = 100; // Play sound this many ms before animation ends
const PTN_NINJA_ANIMATION_DURATION = 300; // PTN Ninja's fixed animation duration
let gameData = {
	id: 0,
	opponent: null,
	my_color: 'white',
	is_my_move: false,
	size: 5,
	time: null,
	increment: null,
	incrementScales: false,
	komi: 0,
	pieces: 21,
	capstones: 1,
	unrated: false,
	tournament: false,
	opening: 'swap',
	triggerMove: 0,
	timeAmount: 0,
	bot: 0,
	is_scratch: true,
	observing: false,
	move_count: 0, // how many moves have been made in this game,
	// move_start is the initial move number of this game.
	// An empty board starts from 0, but a game loaded from
	// TPS may start at some other move.
	// This matters during Undo, because we can't undo beyond
	// the initial board layout received from the TPS.
	move_start: 0,
	move_shown: 0, // which move are we showing (we can show previous moves
	result: '',
	is_game_end: false, // the game has ended and play cannot continue
	awaiting_reconnect: false, // the connection dropped mid-game: locked until the server has the game again
	chatRoom: null, // chat room ID associated with this game
	lastMoveLabel: null, // current move label for chat
	lastShownMoveLabel: null // last move label displayed in chat
};

const defaultPiecesAndCaps = {
	3: [10, 0],
	4: [15, 0],
	5: [21, 1],
	6: [30, 1],
	7: [40, 2],
	8: [50, 2]
};
let hasPlayedHurry = false;

// The last clock values from the server and when they arrived (server.js sets them on each Time message).
// Declared here so reading them before the first Time message, e.g. switching between 2D and 3D, doesn't throw.
let lastTimeUpdate = null;
let lastWt = 0;
let lastBt = 0;

// Board mode switching state
let isSwitchingBoardMode = false;
let pendingServerMoves = [];

function resetGameDataToDefault(){
	gameData = {
		id: 0,
		opponent: null,
		my_color: 'white',
		is_my_move: false,
		size: 5,
		time: null,
		increment: null,
		incrementScales: false,
		komi: 0,
		pieces: 21,
		capstones: 1,
		unrated: false,
		tournament: false,
		opening: 'swap',
		triggerMove: 0,
		timeAmount: 0,
		bot: 0,
		is_scratch: true,
		observing: false,
		move_count: 0,
		move_start: 0,
		move_shown: 0,
		result: '',
		is_game_end: false,
		awaiting_reconnect: false,
		chatRoom: null,
		lastMoveLabel: null,
		lastShownMoveLabel: null
	};
}
function changeScratchBoardSize(){
	const size = document.getElementById("scratchBoardSize").value;
	const piecesCaps = defaultPiecesAndCaps[size];
	if(piecesCaps){
		document.getElementById("scratchPieceCount").value = piecesCaps[0];
		document.getElementById("scratchCapCount").value = piecesCaps[1];
	}
}

function playScratch(){
	resetGameDataToDefault();
	clearStoredNotation();
	clearNotationMenu();
	document.getElementById("open-game-over").style.display = "none";
	if(gameData.observing){
		server.send("Unobserve " + gameData.id);
		gameData.observing = false;
	}
	if(gameData.is_scratch){
		gameData.size = parseInt(document.getElementById("scratchBoardSize").value);
		gameData.pieces = parseInt(document.getElementById("scratchPieceCount").value);
		gameData.capstones = parseInt(document.getElementById("scratchCapCount").value);
		gameData.opening = document.getElementById("scratchOpeningSelect").value;
		gameData.komi = 0;
		gameData.id = 0;
		initBoard();
		if(is2DBoard){
			set2DPlayer(null);
		}
		storeNotation();
	}
	else{
		alert('warning', 'You can`t play a scratch game while playing an online game');
	}
	$("#creategamemodal").modal("hide");
}

// Populate the rules row beneath the players — komi, stone counts, increment,
// extra time — from gameData. Split out of initBoard so a game loaded from a
// PTN can show the same information without also resetting the board.
function renderVariableRules(){
	if(gameData.komi > 0){
		$("#komirule").html("+" + (Math.floor(gameData.komi / 2) || (gameData.komi & 1 ? "" : "0")) + (gameData.komi & 1 ? "&frac12;" : "")).css("display", "");
		$("#komirule-separator").css("display", "");
	}
	else{
		$("#komirule").css("display", "none");
		$("#komirule-separator").css("display", "none");
	}
	$("#piecerule").html(gameData.pieces + "/" + gameData.capstones);

	if(gameData.increment > 0){
		document.getElementById("time-increment").style.display = 'block';
		const $incrementRule = $("#time-increment-rule");
		$incrementRule.css('display', 'block');
		// A scaling increment reads as "+n" / "+2n", matching the create-game
		// dropdown and the seek/watch tables; a fixed one keeps the clock format.
		$incrementRule.html(gameData.incrementScales
			? `+${scalingIncrementLabel(gameData.increment)}`
			: `+${minuteseconds(gameData.increment)}`);
		const inc = Number(gameData.increment);
		const tooltipText = gameData.incrementScales
			? `Time increment - n is the current move number, so the increment grows each move: move 1 = +${inc}s, move 2 = +${inc * 2}s, move 3 = +${inc * 3}s…`
			: 'Time increment - Extra time added each move';
		// If Bootstrap has already initialized a tooltip on this node, it has
		// moved the original title to `data-original-title` and stripped the
		// native `title` — so set both attrs to keep things in sync and avoid
		// a duplicate native browser tooltip showing alongside Bootstrap's.
		if($incrementRule.data('bs.tooltip')){
			$incrementRule.attr('data-original-title', tooltipText).removeAttr('title');
		}
		else{
			$incrementRule.attr('title', tooltipText);
		}
	}

	if(gameData.triggerMove > 0 && gameData.timeAmount > 0){
		document.getElementById("extra-time").style.display = 'block';
		document.getElementById("extra-time-rule").style.display = 'block';
		document.getElementById("extra-time-rule").innerHTML = `${gameData.triggerMove}/+${gameData.timeAmount % 60 ? Math.round(gameData.timeAmount) + "s" : gameData.timeAmount / 60}`;
	}
}

function initBoard(){
	renderVariableRules();
	document.getElementById("player-opp").className = "selectplayer";
	document.getElementById("player-me").className = "";

	// reset the game data and set new values
	if(!is2DBoard){
		board.clear();
		board.create(gameData.size, gameData.pieces, gameData.capstones);
		board.initEmpty();
		return;
	}
	set2DBoard(`[Size "${gameData.size}"][Komi "${gameData.komi/2}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]${gameData.opening !== 'swap' ? `[Opening "${gameData.opening}"]` : ''}`);
	if(gameData.my_color === 'black'){
		setDisable2DBoard(true);
	}
	else{
		setDisable2DBoard(false);
	}
	if(!gameData.is_scratch){
		set2DPlayer(gameData.my_color === 'white' ? 1 : 2);
	}

}

function initCounters(startMove){
	gameData.move_start = startMove;
	gameData.move_count = startMove;
	gameData.move_shown = startMove;
}

function playMoveSound(){
	document.getElementById("move-sound").currentTime = 0;
	document.getElementById("move-sound").play();
}


function incrementMoveCounter(){
	if(gameData.move_shown === gameData.move_count){
		$('.curmove:first').removeClass('curmove');
		$('.moveno'+gameData.move_count+':first').addClass('curmove');
		gameData.move_shown++;
	}
	gameData.move_count++;

	// Sound will be played at end of animation via animation.play(playMoveSound)
	// If animations are disabled, it plays immediately in the callback

	$('#player-me').toggleClass('selectplayer');
	$('#player-opp').toggleClass('selectplayer');

	// In a scratch game I'm playing both colors
	if(gameData.is_scratch){
		if(gameData.my_color === "white"){gameData.my_color = "black";}
		else{gameData.my_color = "white";}
	}

	$('#undo').removeClass('i-requested-undo').removeClass('opp-requested-undo').addClass('request-undo');

	// Flip the active clock in the PTN Ninja iframe so its countdown follows the
	// new turn between server Time updates. Skip during history replay.
	if(is2DBoard && !loadingGameHistory){
		const timerTurn = (gameData.move_count % 2 === 0) ? 1 : 2;
		set2DGameTimerTurn(timerTurn);
	}
}

function load(){
	if(!gameData.is_scratch && !gameData.observing){
		alert('warning',"TPS/PTN won't be displayed in the middle of an online game");
		return;
	}
	clearStoredNotation();
	resetGameDataToDefault();
	clearNotationMenu();
	document.getElementById("open-game-over").style.display = "none";
	$("#creategamemodal").modal("hide");

	server.unobserve();

	const text = document.getElementById("loadptntext").value;
	const tpsRegex = /([,x12345678SC\/]+)\s+(\d+)\s+(\d+|-)/;
	const isTPS = tpsRegex.test(text);
	let parsed = parsePTN(text);
	if(parsed !== null && !isTPS){
		// An empty Size is as unusable as a missing one — and now reaches here,
		// since [Size ""] parses to "" rather than being dropped on the floor.
		if(parsed.tags === undefined || parsed.tags === null
			|| !parsed.tags.Size
		){
			alert('warning','Invalid PTN: no size tag found');
			return;
		}
		$('.player1-name:first').html(parsed.tags.Player1);
		$('.player2-name:first').html(parsed.tags.Player2);
		// The Clock tag is a time control, not a remaining time, so writing it
		// into the clocks verbatim put "10:0 +20 @35 +10:0" where a countdown
		// belongs. Read it apart: the base duration starts both clocks, and the
		// increment and bonus belong in the rules row, rendered further below.
		const clock = parsePTNClock(parsed.tags.Clock);
		if(clock){
			gameData.time = clock.time;
			gameData.increment = clock.increment;
			gameData.incrementScales = clock.incrementScales;
			gameData.triggerMove = clock.triggerMove;
			gameData.timeAmount = clock.timeAmount;
			$('.player1-time:first').html(formatTime(clock.time * 1000));
			$('.player2-time:first').html(formatTime(clock.time * 1000));
		}
		gameData.size = parsed.tags.Size;
		// gameData.komi is half-komi everywhere else — the server assigns the raw
		// field and every consumer halves it — but the Komi tag holds the whole
		// value, so it has to be doubled on the way in. Without this the komi was
		// halved for the rules row below, for the flat count, and again on export.
		gameData.komi = (Number(parsed.tags.Komi) || 0) * 2;
		gameData.pieces = parsed.tags.Flats || defaultPiecesAndCaps[gameData.size][0];
		gameData.capstones = parsed.tags.Caps || defaultPiecesAndCaps[gameData.size][1];
		// The opening variant drives how White's first ply is notated and rendered
		// (Double Black Stack writes it as "2a1"), so it has to be restored from the
		// tag before any move is validated or replayed below.
		gameData.opening = (parsed.tags.Opening || 'swap').trim().toLowerCase();
		// The rules row was cleared by clearNotationMenu above and, unlike a game
		// started from the server, nothing repopulated it — initBoard does that,
		// but calling it here would reset the board we are about to load into.
		renderVariableRules();
	}
	else if(!parsed && !isTPS){
		alert('warning','Invalid PTN/TPS');
		return;
	}

	const resultArray = ['0-1', '1-0', '1/2-1/2', 'F-0', '0-F','R-0', '0-R', '0-0'];

	if(is2DBoard){
		if(parsed && !isTPS){
			if(resultArray.includes(parsed.moves[parsed.moves.length - 1])){
				parsed.moves.pop();
			}
			for(let i = 0; i < parsed.moves.length; i++){
				// Double Black Stack: White's opening ply "2a1" is a valid 2-flat black
				// stack placement, but it matches neither pattern below, so accept it
				// explicitly — otherwise the move list rebuilds a move short and misaligned.
				// Keyed off move_count (as board.loadptn is) rather than the loop index,
				// so that a ply the loop skips cannot shift which ply is treated as the
				// opening.
				const isDbsOpen = (gameData.move_count === 0 && gameData.opening === 'double black stack' && /^2[a-h][1-8]$/.test(parsed.moves[i]));
				if(!isDbsOpen && matchPTNPlacement(parsed.moves[i]) === null && matchPTNMovement(parsed.moves[i]) === null){
					console.warn("unparseable: " + parsed.moves[i]);
					continue;
				}
				notate(parsed.moves[i]);
				incrementMoveCounter();
			}
			set2DBoard(text);
			send2DAction('LAST');
		}
		else{
			const parsedTPS = parseTPS(text);
			//set defaults
			gameData.size = parsedTPS.size;
			gameData.pieces = defaultPiecesAndCaps[gameData.size][0];
			gameData.capstones = defaultPiecesAndCaps[gameData.size][1];
			set2DBoard(`[Size "${gameData.size}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"] [TPS "${text}"]`);
		}
	}
	else{
		dontanimate = true;
		if(parsed && !isTPS){board.loadptn(parsed);}
		else{board.loadtps(text);};
		dontanimate = false;
	}

	document.getElementById("loadptntext").value = "";
}

function loadCurrentGameState(){
	const currentGame = localStorage.getItem("currentGame");
	if(!currentGame){
		alert('warning', 'No current game found in local storage');
		return;
	}
	const parsed = parsePTN(currentGame);
	// The stored PTN carries the opening variant, so honour it here too — the
	// board-mode toggle can run against game data that never saw a Game Start
	// (e.g. a PTN pasted through Load Game). Only override when the tag is
	// actually present, so a live game's opening is never clobbered.
	if(parsed && parsed.tags && parsed.tags.Opening){
		gameData.opening = parsed.tags.Opening.trim().toLowerCase();
	}
	clearNotationMenu();
	// clearNotationMenu() blanks and hides the rules row, and the stored PTN has
	// no Clock tag to rebuild it from — but gameData still holds the time control
	// from Game Start, so repaint from there. Without this, toggling the board
	// mode mid-game dropped the increment ("+n") and extra-time rules.
	renderVariableRules();
	initCounters(0);
	if(is2DBoard){
		set2DBoard(currentGame);
		send2DAction('LAST');
		for(let i = 0; i < parsed.moves.length; i++){
			// Double Black Stack: White's opening ply "2a1" is a valid 2-flat black
			// stack placement, but it matches neither pattern below, so accept it
			// explicitly — otherwise the move list rebuilds a move short and misaligned.
			// Keyed off move_count (as board.loadptn is) rather than the loop index,
			// so that a ply the loop skips cannot shift which ply is treated as the
			// opening.
			const isDbsOpen = (gameData.move_count === 0 && gameData.opening === 'double black stack' && /^2[a-h][1-8]$/.test(parsed.moves[i]));
			if(!isDbsOpen && matchPTNPlacement(parsed.moves[i]) === null && matchPTNMovement(parsed.moves[i]) === null){
				console.warn("unparseable: " + parsed.moves[i]);
				continue;
			}
			notate(parsed.moves[i]);
			incrementMoveCounter();
		}
		if(gameData.is_scratch || checkIfMyMove()){
			setDisable2DBoard(false);
		}
	}
	else{
		dontanimate = true;
		board.loadptn(parsed);
		dontanimate = false;
	}
	// set players
	if(parsed.tags){
		$(".player1-name:first").html(parsed.tags.Player1 || 'You');
		$(".player2-name:first").html(parsed.tags.Player2 || 'You');
	}

	// clearNotationMenu() zeroed the clocks; restore them from the latest
	// server-authoritative values so the built-in clocks don't display 00:00
	// until the next Time message arrives.
	if(lastTimeUpdate){
		if(gameData.is_game_end){
			settimers(lastWt, lastBt);
		}
		else{
			startTime(true);
		}
		// Also forward the current clock state to the PTN Ninja iframe. This
		// covers toggling the 2D board on mid-game (e.g. after refreshing the
		// page with the 2D board disabled): the iframe was not receiving Time
		// updates while hidden, so its clocks would otherwise stay unset until
		// the next move.
		if(is2DBoard){
			forward2DGameTime(lastWt, lastBt);
		}
	}
}

function processPendingServerMoves(){
	isSwitchingBoardMode = false;
	while(pendingServerMoves.length > 0){
		const moveData = pendingServerMoves.shift();
		server.processGameMove(moveData);
	}
}

function adjustBoardWidth(){
	if(is2DBoard){
		set2DBoardPadding();
		return;
	}
	generateCamera();
}

// time controls
function startTime(fromFn){
	if(typeof fromFn === 'undefined' && !server.timervar){return;}
	// The clock only runs once the first move has been played. The server keeps
	// both clocks fixed at the starting time and never ticks pre-game. Players
	// don't receive a Time update before the game starts, but spectators get one
	// on Observe, so without this guard their active clock would count down
	// locally even though the game hasn't started.
	if(gameData.move_count === 0){
		settimers(lastWt, lastBt);
		stopTime();
		return;
	}
	const t = invarianttime();
	const elapsed = t - lastTimeUpdate;
	let t1;
	const isMyMove = checkIfMyMove();
	let t1f=lastWt;
	let t2f=lastBt;

	if(gameData.move_count%2 === 0){
		t1f = Math.max(lastWt - elapsed, 0);
		t1 = t1f;
	}
	else{
		t2f = Math.max(lastBt - elapsed, 0);
		t1 = t2f;
	}
	const nextUpdate = ((t1-1)%100)+1;
	settimers(t1f,t2f);
	if(t1<=10000 && isMyMove && !hasPlayedHurry){
		hasPlayedHurry = true;
		const hurrySound = document.getElementById("hurry-sound");
		hurrySound.currentTime = 0;
		hurrySound.play();
	}
	if(!isMyMove){
		hasPlayedHurry = false;
	}
	clearTimeout(server.timervar);
	server.timervar = setTimeout(startTime, nextUpdate);
}

function stopTime(){
	clearTimeout(server.timervar);
	server.timervar = null;
}

// Forward authoritative clock values from the PlayTak server to the PTN Ninja
// iframe (when the 2D board is active). Enables live countdown on first call.
// The caller passes the raw remaining-time values from the last authoritative
// server Time update (lastWt/lastBt). Since the iframe stamps its reference
// point to "now" (Date.now()) when the message arrives, we subtract the time
// elapsed since lastTimeUpdate from the active side so the forwarded values
// correspond to the current moment. Without this, toggling the board on
// after a delay would freeze the iframe clock at the stale snapshot value.
function forward2DGameTime(p1t, p2t){
	if(!is2DBoard){return;}
	// Mirror startTime(): the clock is not live until the first move is played.
	const gameStarted = gameData.move_count > 0;
	const timerTurn = (gameData.move_count % 2 === 0) ? 1 : 2;
	let time1 = p1t;
	let time2 = p2t;
	if(gameStarted && lastTimeUpdate && !gameData.is_game_end){
		const elapsed = Math.max(invarianttime() - lastTimeUpdate, 0);
		if(timerTurn === 1){
			time1 = Math.max(p1t - elapsed, 0);
		}
		else{
			time2 = Math.max(p2t - elapsed, 0);
		}
	}
	set2DGameTime({
		time1: time1,
		time2: time2,
		timerTurn: timerTurn
	});
	set2DTimerLive(gameStarted && !gameData.is_game_end);
}

function settimers(p1t,p2t,noHurry){
	$('.player1-time:first').html(formatTime(p1t));
	$('.player2-time:first').html(formatTime(p2t));
	if(p1t <= 10000 && !noHurry){
		$('.player1-time:first').addClass("hurrytime");
	}
	else{
		$('.player1-time:first').removeClass("hurrytime");
	}
	if(p2t <= 10000 && !noHurry){
		$('.player2-time:first').addClass("hurrytime");
	}
	else{
		$('.player2-time:first').removeClass("hurrytime");
	}
}

function getZero(t){
	return t < 10 ? '0' + t : t;
}

function formatTime(time){
	if(time < 0){
		time = 0;
	}
	if(time > 59900){
		const st = Math.ceil(time/1000);
		return Math.floor(st/60) + ':' + getZero(st%60);
	}
	else{
		const dst = Math.ceil(time/100);
		return getZero(Math.floor(dst/10)) + ".<span style='font-size:70%;'>" + (dst%10) + "</span>";
	}
}
// notation controls
function clearNotationMenu(){
	const tbl = document.getElementById("moveslist");
	while(tbl.rows.length > 0){tbl.deleteRow(0);}
	document.getElementById("time-increment-rule").innerHTML = '';
	document.getElementById("time-increment-rule").style.display = "none";
	document.getElementById("time-increment").style.display = "none";

	document.getElementById("extra-time-rule").innerHTML = '';
	document.getElementById("extra-time-rule").style.display = "none";
	document.getElementById("extra-time").style.display = "none";
	$('#draw').removeClass('i-offered-draw').removeClass('opp-offered-draw').addClass('offer-draw');
	stopTime();
	if(is2DBoard){
		set2DTimerLive(false);
	}

	$('#player-me-name').removeClass('player1-name');
	$('#player-me-name').removeClass('player2-name');
	$('#player-opp-name').removeClass('player1-name');
	$('#player-opp-name').removeClass('player2-name');

	$('#player-me-time').removeClass('player1-time');
	$('#player-me-time').removeClass('player2-time');
	$('#player-opp-time').removeClass('player1-time');
	$('#player-opp-time').removeClass('player2-time');

	$('#player-me').removeClass('selectplayer');
	$('#player-opp').removeClass('selectplayer');

	//i'm always black after clearing
	$('#player-me-name').addClass('player2-name');
	$('#player-opp-name').addClass('player1-name');

	$('#player-me-time').addClass('player2-time');
	$('#player-opp-time').addClass('player1-time');

	$('#player-me-img').removeClass("iswhite");
	$('#player-me-img').addClass("isblack");
	$('#player-opp-img').removeClass("isblack");
	$('#player-opp-img').addClass("iswhite");

	$('#player-opp').addClass('selectplayer');

	$('.player1-name:first').html('You');
	$('.player2-name:first').html('You');
	settimers(0, 0, true);

	$('#gameoveralert').modal('hide');
}

function getCurrentNotationRow(){
	const moveList = document.getElementById("moveslist");
	return moveList.rows[moveList.rows.length - 1];
}

function insertNewNotationRow(rowNum){
	const moveList = document.getElementById("moveslist");
	// make a new row
	const row = moveList.insertRow();
	// insert the numbering cell
	const cell0 = row.insertCell(0);
	cell0.innerHTML = rowNum + '.';

	// insert the left and right cell
	row.insertCell(1);
	row.insertCell(2);
	return row;
}

function clearStoredNotation(){
	localStorage.removeItem("currentGame");
}

function storeNotation(txt){
	localStorage.setItem("currentGame", txt ? txt: getNotation());
}

function notate(txt){
	if(txt==='R-0'||txt==='0-R'||txt==='F-0'||txt==='0-F'||txt==='1-0'||txt==='0-1'||txt==='1/2-1/2'){
		const moveList = document.getElementById("moveslist");
		const row = moveList.insertRow();
		const cell0 = row.insertCell(0);
		cell0.innerHTML = '';
		const cell1 = row.insertCell(1);
		cell1.innerHTML = txt;
		$('#notationbar').scrollTop(10000);
		return;
	}

	if(txt === 'load'){
		// If move_count is odd, then this initial position goes
		// in the left column and the next move will go in the right column.
		// If move_count is even, then the left column will be empty, and
		// this initial position goes in the right column,
		// and the next move will go in the left column of the next row
		if(gameData.move_count % 2 === 1){
			const row = this.insertNewNotationRow(Math.floor(gameData.move_count / 2 + 1));
			const cell1 = row.cells[1];
			cell1.innerHTML = '<a href="#" onclick="showMove('+(gameData.move_count)+');"><span class="curmove moveno'+(gameData.move_count-1)+'">' + txt + '</span></a>';
		}
		else{
			const row = this.insertNewNotationRow(Math.floor(gameData.move_count / 2 + 1) - 1);
			const cell1 = row.cells[1];
			cell1.innerHTML = '<span>--</span>';
			const cell2 = row.cells[2];
			cell2.innerHTML = '<a href="#" onclick="showMove('+(gameData.move_count)+');"><span class="curmove moveno'+(gameData.move_count-1)+'">' + txt + '</span></a>';
		}
		return;
	}

	// if the move count is non-zero and is an odd# then the code
	// assumes there must be a row in the moves list table that
	// we can add a new cell to.
	if(gameData.move_count !== 0 && gameData.move_count % 2 === 1){
		const row = this.getCurrentNotationRow();
		const cell2 = row.cells[2];
		if(cell2){
			cell2.innerHTML = '<a href="#" onclick="showMove('+(gameData.move_count+1)+');"><span class=moveno'+gameData.move_count+'>'+txt+'</span></a>';
		}
	}
	else{
		const row = this.insertNewNotationRow(Math.floor(gameData.move_count / 2 + 1));
		// get the left cell of the new row
		const cell1 = row.cells[1];
		cell1.innerHTML = '<a href="#" onclick="showMove('+(gameData.move_count+1)+');"><span class=moveno'+gameData.move_count+'>'+txt+'</span></a>';
	}
	$('#notationbar').scrollTop(10000);

	// Track current move label for chat
	if(!gameData.is_scratch && gameData.chatRoom){
		const moveNum = Math.floor(gameData.move_count / 2) + 1;
		const isWhite = gameData.move_count % 2 === 0;
		gameData.lastMoveLabel = moveNum + (isWhite ? '. ' : '... ') + txt;
	}
}

function updateLastMove(move){
	if(gameData.move_count <= gameData.move_start){return;}
	gameData.move_count = gameData.move_count - 1;
	gameData.move_shown = gameData.move_shown - 1;
	$('#player-me').toggleClass('selectplayer');
	$('#player-opp').toggleClass('selectplayer');

	if(gameData.is_scratch){
		if(gameData.my_color === "black"){gameData.my_color = "white";}
		else{gameData.my_color = "black";}
	}

	//fix notation
	const moveList = document.getElementById("moveslist");
	let lr = moveList.rows[moveList.rows.length - 1];
	const tempCount = gameData.move_count - 1;
	// clears out the next row
	if(gameData.move_count % 2 == 0){
		moveList.deleteRow(moveList.rows.length - 1);
		// update the inner html of the last cell
		lr = moveList.rows[moveList.rows.length - 1];
		lr.cells[2].innerHTML = '<a href="#" onclick="showMove('+(gameData.move_count)+');"><span class=moveno'+tempCount+'>'+move+'</span></a>';
	}
	else{
		lr.cells[1].innerHTML = '<a href="#" onclick="showMove('+(gameData.move_count)+');"><span class=moveno'+tempCount+'>'+move+'</span></a>';
		lr.cells[2].innerHTML = '';
	}
	$('.curmove:first').removeClass('curmove');
	$('.moveno'+(tempCount)+':first').addClass('curmove');
	storeNotation();
}

function firstMove(){
	setShownMove(gameData.move_start);
	if(is2DBoard){
		send2DAction('FIRST');
		setDisable2DBoard(true);
		return;
	}
	board.showmove(gameData.move_start, true);
}

function lastMove(){
	setShownMove(gameData.move_count);
	if(is2DBoard){
		send2DAction('LAST');
		if(checkIfMyMove()){
			setDisable2DBoard(false);
		}
		return;
	}
	board.showmove(gameData.move_count, true);
}

function previousMove(){
	const moveId = gameData.move_shown - 1;
	if(gameData.move_count <= gameData.move_start || moveId > gameData.move_count || moveId < gameData.move_start || (gameData.move_shown === moveId && !override)){
		return;
	}
	setShownMove(moveId);
	if(is2DBoard){
		send2DAction('PREV');
		setDisable2DBoard(true);
		return;
	}
	board.showmove(moveId, true);
}

function nextMove(){
	const moveId = gameData.move_shown+1;
	if(gameData.move_count <= gameData.move_start || moveId > gameData.move_count || moveId < gameData.move_start || (gameData.move_shown === moveId && !override)){
		return;
	}
	setShownMove(moveId);
	if(is2DBoard){
		send2DAction('NEXT');
		if(moveId === gameData.move_count && checkIfMyMove()){
			setDisable2DBoard(false);
		}
		return;
	}
	board.showmove(moveId, true);
}

function showMove(moveId){
	if(is2DBoard){
		setDisable2DBoard(true);
		goToPly(moveId - 1);
		setShownMove(moveId);
		if(moveId === gameData.move_count && checkIfMyMove()){
			setDisable2DBoard(false);
		}
	}
	else{
		setShownMove(moveId);
		board.showmove(moveId, true);
	}
}

function setShownMove(moveId){
	gameData.move_shown = moveId;
	$('.curmove:first').removeClass('curmove');
	$('.moveno'+(gameData.move_shown - 1)+':first').addClass('curmove');
}

function undoMove(){
	// we can't undo before the place we started from
	if(gameData.move_count <= gameData.move_start){return;}

	// Insert undo marker in game chat
	if(!gameData.is_scratch && gameData.chatRoom){
		const undoneIdx = gameData.move_count - 1;
		const moveNum = Math.floor(undoneIdx / 2) + 1;
		const wasWhite = undoneIdx % 2 === 0;
		const label = 'Undo ' + moveNum + (wasWhite ? '.' : '...');
		chathandler.insertMoveMarker(gameData.chatRoom, label);
	}

	// Save current view position
	const wasViewingHistory = gameData.move_shown !== gameData.move_count;
	const oldViewPos = gameData.move_shown;
	// ensure we are on the last move first
	if(is2DBoard){
		// Delete the last ply before jumping to the end,
		// otherwise we risk triggering a 'game over' message from ptn.ninja
		send2DAction('DELETE_PLY', gameData.move_count - 1);
	}
	lastMove();
	gameData.move_count--;
	// Preserve view position if we were viewing history, otherwise show latest
	if(wasViewingHistory && oldViewPos <= gameData.move_count){
		gameData.move_shown = oldViewPos;
	}
	else{
		gameData.move_shown = gameData.move_count;
	}
	if(!is2DBoard){
		board.undo();
		// If viewing history, restore that view
		if(wasViewingHistory && oldViewPos <= gameData.move_count){
			board.showmove(oldViewPos, true);
		}
	}
	$('#player-me').toggleClass('selectplayer');
	$('#player-opp').toggleClass('selectplayer');

	if(gameData.is_scratch){
		if(gameData.my_color === "white"){gameData.my_color = "black";}
		else{gameData.my_color = "white";}
	}

	//fix notation
	const moveList = document.getElementById("moveslist");
	let lr = moveList.rows[moveList.rows.length - 1];

	// first check if we are undoing the last move that finished
	// the game, if we have to do something a bit special
	const txt1 = lr.cells[1].innerHTML.trim();
	if(/^[01FR]-[012FR]|1\/2-1\/2$/.test(txt1)){
		moveList.deleteRow(moveList.rows.length - 1);
		lr = moveList.rows[moveList.rows.length - 1];
		gameData.is_game_end = false;
	}

	if(gameData.move_count % 2 == 0){
		moveList.deleteRow(moveList.rows.length - 1);
	}
	else{
		lr.cells[2].innerHTML = "";
	}

	// Update moves panel highlight - preserve history view position if applicable
	$('.curmove:first').removeClass('curmove');
	$('.moveno'+(gameData.move_shown-1)+':first').addClass('curmove');
	storeNotation();

	// Flip the active clock in the PTN Ninja iframe back to the undone player's
	// side. The subsequent server Time message will correct clock values.
	if(is2DBoard){
		const timerTurn = (gameData.move_count % 2 === 0) ? 1 : 2;
		set2DGameTimerTurn(timerTurn);
		// Give the board back when the undo makes it my move. This used to wait
		// for PTN Ninja to echo the DELETE_PLY sent above, which it no longer
		// does for a host's own commands.
		if(!gameData.observing && checkIfMyMove()){
			setDisable2DBoard(false);
		}
	}
}

function checkIfMyMove(){
	if(gameData.is_scratch){return true;}
	if(gameData.observing || gameData.awaiting_reconnect){return false;}
	const toMove = (gameData.move_count % 2 === 0) ? "white" : "black";
	return toMove === gameData.my_color;
}

// Opening variants. The array index is the compact code used on the space-delimited
// Seek wire protocol; the string is the canonical PTN Ninja "Opening" tag value.
const OPENING_NAMES = ['swap', 'double black stack'];
function openingNameFromCode(code){
	return OPENING_NAMES[code] || 'swap';
}
function openingCodeFromName(name){
	const i = OPENING_NAMES.indexOf(name);
	return i < 0 ? 0 : i;
}

// A scaling increment written the way the create-game dropdown labels it and
// the seek/watch tables render it: "n" for 1, "2n" for 2. Shared so the rules
// row beneath the players can't drift from those.
function scalingIncrementLabel(increment){
	const inc = Number(increment);
	return inc === 1 ? "n" : inc + "n";
}

// Time-control display for the seek/watch tables and the playtak-games table.
// "10 + 20" = 10 min base with a 20 s increment; "10 min" when there's no
// increment. With increment scaling the increment is shown as n (the move
// number it scales by): "10 + n", "5 + 2n".
function formatTimeControl(timeSeconds, increment, incrementScales){
	const mins = Math.floor(timeSeconds / 60);
	const inc = Number(increment);
	if(inc > 0){
		const incText = incrementScales ? scalingIncrementLabel(inc) : inc;
		return mins + " + " + incText;
	}
	return mins + " min";
}
// Extra ("byoyomi-style") time display, e.g. "+5 min @35" — 5 minutes added
// once the game reaches move 35.
function formatExtraTime(timeAmountMinutes, triggerMove){
	return "+" + extraTimeLabel(timeAmountMinutes * 60) + " @" + triggerMove;
}
// Whole minutes as "5 min"; anything not a whole minute (bots/other clients) as seconds, "10s".
function extraTimeLabel(seconds){
	const secs = Math.round(seconds);
	return secs % 60 ? secs + "s" : (secs / 60) + " min";
}

function isWhitePieceToMove(){
	// white always goes first, so must pick up a black piece
	if(gameData.move_count === 0){return false;}
	// black always goes second, so must pick up a white piece
	if(gameData.move_count === 1){return true;}
	// after that, if we've made an even number of moves, then it is
	// white's turn, and she must pick up a white piece
	return gameData.move_count % 2 === 0;
}

function sendMove(move){
	if(gameData.is_scratch){return;}
	server.send("Game#" + gameData.id + " " + move);
}

function getLeftPadding(){
	const notation = document.getElementById("rmenu");
	const notationAttr = notation.hasAttribute("hidden");
	const notationHiddenState = (typeof notationAttr !== undefined && notationAttr !== false);
	const settingsDrawer = document.getElementById("settings-drawer");
	const settingsAttr = settingsDrawer.hasAttribute("hidden");
	const settingsDrawerHiddenState = (typeof settingsAttr !== undefined && settingsAttr !== false);
	let leftPadding = (notationHiddenState ? 0 : 209) + BOARD_PADDING;
	if(!settingsDrawerHiddenState && notationHiddenState){
		leftPadding = 209 + BOARD_PADDING;
	}
	return leftPadding;
}

function getRightPadding(){
	const chat = document.getElementById("cmenu");
	const chatAttr = chat.hasAttribute("hidden");
	const chatHiddenState = (typeof chatAttr !== undefined && chatAttr !== false);

	return (chatHiddenState ? 0 : 24 + (+localStorage.getItem("chat_size") || 180)) + BOARD_PADDING;
}

function gameOver(preMessage){
	preMessage = (typeof preMessage === 'undefined') ? "" : preMessage + " ";
	alert("info",preMessage + "Game over! " + gameData.result);
	gameData.is_game_end = true;
	if(is2DBoard){
		setDisable2DBoard(true);
	}
	notate(gameData.result);
	storeNotation();
}

function handleGameOverState(){
	document.getElementById("open-game-over").style.display = "flex";
	let msg = "Game over <span class='bold'>" + gameData.result + "</span><br>";
	let type;

	if(gameData.result === "R-0" || gameData.result === "0-R"){
		type = "making a road";
	}
	else if(gameData.result === "F-0" || gameData.result === "0-F"){
		if(!is2DBoard){
			gameData.flatCount = board.flatscore();
		}
		let komi = "";
		if(gameData.komi > 0){
			komi = "+" + ((Math.floor(gameData.komi / 2) || (gameData.komi & 1 ? "" : "0")) + (gameData.komi & 1 ? "&frac12;" : ""));
		}
		type = "having more top flats (" + gameData.flatCount[0] + " to " + gameData.flatCount[1] + komi + ")";
	}
	else if(gameData.result === "1-0" || gameData.result === "0-1"){
		type = "resignation or time";
	}

	if(gameData.result === "R-0" || gameData.result === "F-0" || gameData.result === "1-0"){
		if(gameData.observing === true){
			msg += "White wins by " + type;
		}
		else if(gameData.my_color === "white"){
			msg += "You win by " + type;
		}
		else{
			msg += "Your opponent wins by " + type;
		}
	}
	else if(gameData.result === "1/2-1/2"){
		msg += "The game is a draw!";
	}
	else if(gameData.result === "0-0"){
		msg += "The game is aborted!";
	}
	else{
		//black wins
		if(gameData.observing === true){
			msg += "Black wins by " + type;
		}
		else if(gameData.my_color === "white"){
			msg += "Your opponent wins by " + type;
		}
		else{
			msg += "You win by " + type;
		}
	}
	// get the game object and check if it's a bot game
	const localGameData = JSON.parse(localStorage.getItem("current-game-data"));
	if(!gameData.observing && (localGameData && !localGameData.bot)){
		document.getElementById("rematch").style.display = "block";
	}

	$("#gameoveralert-text").html(msg);
	$("#gameoveralert").modal("show");
	gameData.is_scratch = true;
}

function onKeyUp(e){
	switch (e.keyCode){
		case 27://ESC
			if(!is2DBoard){
				board.cancelMove();
			}
			break;
		case 38://UP
			stepback();
			break;
		case 40://DOWN
			stepforward();
			break;
	}
}

function removeEventListeners(){
	if(canvas){
		canvas.removeEventListener("mousedown", onDocumentMouseDown, false);
		canvas.removeEventListener("mouseup", onDocumentMouseUp, false);
		canvas.removeEventListener("mousemove", onDocumentMouseMove, false);
		canvas.removeEventListener("contextmenu", function(e){
			e.preventDefault();
		}, false);
	}
	window.removeEventListener("resize", onWindowResize, false);
	window.removeEventListener("keyup", onKeyUp, false);
}
