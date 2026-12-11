let ptnNinjaHasLoaded = false;
// Whether PTN Ninja has said READY since this page loaded
let ptnNinjaWasReady = false;
const ninja = document.getElementById("ninja");

async function messageHandler(event){
	if(event.source !== ninja.contentWindow){
		return;
	}
	const { action, value } = event.data;
	// Consider the PTN Ninja embed loaded after first GAME_STATE message
	if(!ptnNinjaHasLoaded){
		if(action === "GAME_STATE"){
			ptnNinjaHasLoaded = true;
			load2DSettings();
			initBoard();
			server.connect();
			if(location.search.slice(0,6)===('?load=')){
				const text = decodeURIComponent(location.search.split('?load=')[1]);
				document.getElementById("loadptntext").value = text;
				document.title = "Tak Review";
				playtakSession.hideLanding();
				load();
			}
		}
		else{
			return; // Ignore other messages until ptn.ninja is fully loaded
		}
	}
	switch (action){
		case "SET_UI":
			// check for the key is in the object
			if(value.hasOwnProperty("board3D")){
				playtakSettings.set('ninjaBoard3D', value.board3D);
				document.getElementById("2d-3d-toggle").checked = value.board3D;
				const options = document.getElementById('2d-board-3d-options');
				if(document.getElementById('2d-3d-toggle').checked){
					options.style.display = 'flex';
				}
				else{
					options.style.display = 'none';
				}
			}
			if(value.hasOwnProperty("animateBoard")){
				document.getElementById("2d-animations-toggle").checked = value.animateBoard;
				playtakSettings.set('ninjaAnimations', value.animateBoard);
			}
			if(value.hasOwnProperty("axisLabels")){
				document.getElementById("2d-axis-toggle").checked = value.axisLabels;
				playtakSettings.set('ninjaAxisLabels', value.axisLabels);
			}
			if(value.hasOwnProperty("axisLabelsSmall")){
				document.getElementById("2d-axis-small-toggle").checked = value.axisLabelsSmall;
				playtakSettings.set('ninjaAxisLabelsSmall', value.axisLabelsSmall);
			}
			if(value.hasOwnProperty("highlightSquares")){
				document.getElementById("2d-highlight-toggle").checked = value.highlightSquares;
				playtakSettings.set('ninjaHighlightSquares', value.highlightSquares);
			}
			break;
		case "GAME_STATE":
			if(!gameData.is_game_end && value.isGameEnd === true){
				if(value.flatsWithoutKomi){
					gameData.flatCount = value.flatsWithoutKomi;
				}
				if(value.result && value.result.text){
					gameData.result = value.result.text;
				}
				else if(gameData.is_scratch){
					gameData.result = "Game Over";
				}

				if(!gameData.is_scratch){
					handleGameOverState();
				}
				gameOver();
			}
			break;
		case "INSERT_PLY":
			// send move to server;
			if(!gameData.is_scratch && !gameData.observing && checkIfMyMove()){
				server.send(TakProtocol.commands.move(gameData.id, fromPTN(value)));
				setDisable2DBoard(true);
			}
			// Double Black Stack: white's first ply is written "2a1". PTN Ninja
			// emits a plain "a1" for the placement, so add the leading "2"
			// ourselves (idempotent — mirrors TakGame's notation and
			// server.js processGameMove). The server send above is unaffected:
			// fromPTN ignores a placement's leading count.
			let plyNotation = value;
			if(gameData.opening === 'double black stack' && gameData.move_count === 0 && !/^2/.test(plyNotation)){
				plyNotation = '2' + plyNotation;
			}
			notate(plyNotation);
			incrementMoveCounter();
			storeNotation();
			// Play sound: if animations enabled, delay to sync with PTN Ninja animation
			if(playtakSettings.get('ninjaAnimations') === true){
				setTimeout(playMoveSound, PTN_NINJA_ANIMATION_DURATION - SOUND_OFFSET_BEFORE_ANIMATION_END);
			}
			else{
				playMoveSound();
			}
			break;
		case "DELETE_PLY":
			// Only from a PTN Ninja that still echoes the host's commands;
			// undoMove does this itself now
			if(!gameData.observing && checkIfMyMove()){
				setDisable2DBoard(false);
			}
			break;
		case "READY":
			// PTN Ninja says READY each time it loads. The first is this page's
			// own load; another means it reloaded itself, as it does after one of
			// its releases, and has lost its settings and game.
			if(ptnNinjaWasReady){
				restore2DBoard();
			}
			ptnNinjaWasReady = true;
			break;
		case "UNHANDLED_KEY":
			onKeyUp(value);
			break;
		default:
			break;
	}
}

// Give a PTN Ninja that has just reloaded its settings, the game as it
// stands, and whose move it is
function restore2DBoard(){
	if(!is2DBoard){
		return;
	}
	load2DSettings();
	set2DBoard(getNotation());
	send2DAction('LAST');
	setShownMove(gameData.move_count);
	if(!gameData.is_scratch && !gameData.observing){
		set2DPlayer(gameData.my_color === 'white' ? 1 : 2);
	}
	setDisable2DBoard(!(gameData.is_scratch || checkIfMyMove()));
	if(lastTimeUpdate){
		forward2DGameTime(lastWt, lastBt);
	}
}

function init2DBoard(){
	set2DBoardPadding();
	window.addEventListener("message", messageHandler, false);
	window.addEventListener("keyup", onKeyUp, false);
}

function removeBoardMessageHandler(){
	window.removeEventListener("message", messageHandler);
}

function send2DAction(action, value){
	ninja.contentWindow.postMessage({
		action,
		value
	}, '*');
}

function set2DPlayer(value){
	send2DAction('SET_PLAYER', value);
}

function goToPly(moveId){
	send2DAction('GO_TO_PLY', {
		plyID: moveId,
		isDone: true
	});
}

function set2DUI(value){
	send2DAction('SET_UI', value);
}

function set2DBoard(value){
	send2DAction('SET_CURRENT_PTN', value);
}

function appendPly(value){
	send2DAction('APPEND_PLY', value);
}

function setDisable2DBoard(value){
	send2DAction('SET_UI', {
		disableBoard: value
	});
}

function set2DGameTime(payload){
	// payload: { time1, time2, timerTurn, lastTimeUpdateWall? }
	// `lastTimeUpdateWall` (Date.now()) lets PTN Ninja compensate for
	// postMessage transit delay and stay in sync with this frame's clock.
	const augmented = {
		lastTimeUpdateWall: Date.now(),
		...payload
	};
	send2DAction('SET_GAME_TIME', augmented);
}

function set2DGameTimerTurn(turn){
	send2DAction('SET_GAME_TIMER_TURN', turn);
}

function set2DTimerLive(value){
	send2DAction('SET_TIMER_LIVE', Boolean(value));
}

function set2DBoardPadding(){
	const notationWidth = document.getElementById("rmenu").clientWidth;
	const settingsWidth = document.getElementById("settings-drawer").clientWidth;
	const chat = document.getElementById("cmenu");
	const chatAttr = chat.hasAttribute("hidden");
	const chatHiddenState = (typeof chatAttr !== undefined && chatAttr !== false);
	let paddingLeft = settingsWidth > 0 ? settingsWidth : notationWidth;
	let paddingRight = (chatHiddenState ? 0 : playtakSettings.get('chatWidth') + 10);
	const ninja = document.getElementById("ninja");
	ninja.style.paddingLeft = paddingLeft + "px";
	ninja.style.paddingRight = paddingRight + "px";
}