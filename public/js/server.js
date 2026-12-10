let loadingGameHistory = false;

function randomtoken(){
	let a,b;
	let s=Math.random()+";"+Math.random()+";"+Math.random()+";"+(+new Date())+";";
	if(window.crypto){
		const arr = new Uint8Array(16);
		crypto.getRandomValues(arr);
		for(b=0;b<16;b++){
			s+=arr[b]+";";
		}
	}
	if(window.performance && performance.now){
		s+=performance.now()+";";
	}
	const rands=[0,0,0,0];
	const muls=[10007,10069,10093,10099];
	const mods=[2000000011,2000000063,2000000099,2000000333];
	for(a=0;a<s.length;a++){
		for(b=0;b<4;b++){
			const cc=s.charCodeAt(a);
			rands[b]=((rands[b]^cc)*muls[b])%mods[b];
		}
	}
	let out="";
	for(a=0;a<4;a++){
		for(b=0;b<5;b++){
			out+=String.fromCharCode(97+rands[a]%26);
			rands[a]=Math.floor(rands[a]/26);
		}
	}
	return out;
}
function refreshguesttoken(){
	const now=+new Date();
	const tokenexpire=+localStorage["guesttokendecay"];
	if(tokenexpire && now<tokenexpire){
		localStorage.setItem("guesttokendecay",now+3600*1000*4);
	}
}
refreshguesttoken();
setInterval(refreshguesttoken,3600*1000);

let waitinginterval=null;
function waitforreply(){
	if(waitinginterval===null){
		waitinginterval=setInterval(waitedtoolong,4000);
	}
}
function gotreply(){
	if(waitinginterval!==null){
		clearInterval(waitinginterval);
		waitinginterval=null;
	}
}

// every line from the server, and the socket closing (src/shared/connection)
takConnection.onEvent((ev, line) => {
	gotreply();
	server.msg(line, ev);
});
takConnection.onClose(() => {
	gotreply(); // no reply can come on a closed socket; stop the "Server unresponsive" alert
	server.loggedin=false;
	resetToLoginState();
	document.getElementById("onlineplayers").style.display = "none";
	if(gameData.id && !gameData.is_scratch && !gameData.is_game_end){
		// keep the game on screen but locked until the server has it again (see Welcome)
		gameData.awaiting_reconnect = true;
		if(is2DBoard){setDisable2DBoard(true);}
	}
	else{
		gameData.is_scratch = true;
		gameData.observing = false;
		gameData.id = 0;
	}
	document.title = "Play Tak";
	server.myname=null;
	server.updateplayerinfo();
	stopTime();
	if(is2DBoard){
		set2DTimerLive(false);
	}
	document.getElementById("removeSeek").removeAttribute("disabled");
	document.getElementById("createSeek").removeAttribute("disabled");

	if(localStorage.getItem('keeploggedin')==='true' && !server.anotherlogin){
		alert("info","Connection lost. Trying to reconnect...");
		server.startLoginTimer();
	}
	else{
		alert("info","You're disconnected from server");
	}
});

function waitedtoolong(){
	alert("danger","Server unresponsive");
}

function invarianttime(){
	if(window.performance && performance.now){
		return Math.floor(performance.now());
	}
	return +(new Date());
}

function minuteseconds(seconds){
	seconds=+seconds;
	const minutes=Math.floor(seconds/60);
	seconds=seconds%60;
	return (minutes>0?minutes:"")+":"+(seconds<10?"0":"")+seconds;
}

async function getPlayersRating(playerName){
	if(!playerName){
		return 0;
	}
	// if player name is guest then return
	if(playerName.startsWith("Guest")){
		return 0;
	}
	// set the url based on the current host
	let url = '';
	// if localhost, use the local server
	if(window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"){
		url = 'http://' + window.location.hostname + ':3004/v1/ratings/' + playerName;
	}
	// if in beta use the beta api url
	else if(window.location.host.indexOf("beta") > -1){
		url = 'https://api.beta.playtak.com/v1/ratings/' + playerName;
	}
	else{
		url = 'https://api.playtak.com/v1/ratings/' + playerName;
	}
	// fetch the data from the server
	try{
		const response = await fetch(url);
		if(!response.ok){
			throw new Error(`Response status: ${response.status}`);
		}
		const json = await response.json();
		if(json.rating){
			const rating = Math.floor(json.rating);
			if(playerName === server.myname){
				server.updatePlayerRatingInfo(rating);
			}
			return rating;
		}
		else{
			return 0;
		}
	}
	catch(error){
		console.error(error.message);
		return null;
	}
}

// Must use 'var' because inline HTML onclick handlers access this via window.server
var server = {
	timeoutvar: null,
	myname: null,
	myRating: 0,
	tries: 0,
	timervar: null,
	lastTimeUpdate: null,
	anotherlogin: false,
	loggedin: false,
	newSeek: false,

	// a place or spread event from TakProtocol.parse
	processGameMove: function(move){
		if(move.type === 'place'){
			if(is2DBoard){
				// Double Black Stack: white's first ply is written "2a1"
				const dbsPrefix = (gameData.opening === 'double black stack' && gameData.move_count === 0) ? '2' : '';
				const stone = {wall: 'S', cap: 'C', flat: ''}[move.stone];
				appendPly(`${dbsPrefix}${stone}${move.square}`);
				notate(`${dbsPrefix}${stone}${move.square.toLowerCase()}`);
				incrementMoveCounter();
				storeNotation();
				if(!loadingGameHistory){
					if(playtakSettings.get('ninjaAnimations') === true){
						setTimeout(playMoveSound, PTN_NINJA_ANIMATION_DURATION - SOUND_OFFSET_BEFORE_ANIMATION_END);
					}
					else{
						playMoveSound();
					}
				}
				if(!checkIfMyMove() || gameData.move_shown !== gameData.move_count){
					setDisable2DBoard(true);
				}
				else{
					setDisable2DBoard(false);
				}
			}
			else{
				board.serverPmove(move.square.charAt(0), Number(move.square.charAt(1)), {wall: 'W', cap: 'C'}[move.stone], loadingGameHistory);
			}
		}
		else if(move.type === 'spread'){
			if(is2DBoard){
				const ptn = toPTN(`M ${move.from} ${move.to} ${move.drops.join(" ")}`);
				appendPly(ptn);
				notate(ptn);
				incrementMoveCounter();
				storeNotation();
				if(!loadingGameHistory){
					if(playtakSettings.get('ninjaAnimations') === true){
						setTimeout(playMoveSound, PTN_NINJA_ANIMATION_DURATION - SOUND_OFFSET_BEFORE_ANIMATION_END);
					}
					else{
						playMoveSound();
					}
				}
				if(!checkIfMyMove() || gameData.move_shown !== gameData.move_count){
					setDisable2DBoard(true);
				}
				else{
					setDisable2DBoard(false);
				}
			}
			else{
				board.serverMmove(
					move.from.charAt(0),
					Number(move.from.charAt(1)),
					move.to.charAt(0),
					Number(move.to.charAt(1)),
					move.drops,
					loadingGameHistory
				);
			}
		}
		// The server sends the Time update immediately BEFORE the move message,
		// so when that Time arrived move_count was still the pre-move value: the
		// clock was frozen (pre-game) or stopped, and only the next move's Time
		// would restart it. Now that the move is applied and move_count is
		// current, (re)start the clocks so they begin counting the new side's
		// time right away. Skipped during the initial history burst, which ends
		// when the first Time message clears loadingGameHistory.
		if(!loadingGameHistory && lastTimeUpdate && !gameData.is_game_end){
			startTime(true);
			forward2DGameTime(lastWt, lastBt);
		}
	},

	connect: function(){
		if(this.anotherlogin){
			return;
		}
		takConnection.connect();
	},
	logout: function(){
		localStorage.removeItem('keeploggedin');
		localStorage.removeItem('usr');
		localStorage.removeItem('token');
		localStorage.removeItem('isLoggedIn');
		localStorage.removeItem("guesttoken");
		localStorage.removeItem("guesttokendecay");
		this.myname = null;
		this.updatePlayerRatingInfo(0);
		document.getElementById("removeSeek").removeAttribute("disabled");
		document.getElementById("createSeek").removeAttribute("disabled");
		resetToLoginState();
		if(takConnection.state < WebSocket.CLOSING){
			takConnection.close();
			alert("info","Disconnnecting from server....");
		}
	},
	loginbutton: function(){
		this.logout();
		showElement('landing');
	},
	loginTimer: null,
	startLoginTimer: function(){
		if(server.loginTimer !== null){return;}
		server.loginTimer = setTimeout(server.loginTimerFn,5000);
	},
	stopLoginTimer: function(){
		if(server.loginTimer == null){return;}
		clearTimeout(server.loginTimer);
		server.loginTimer = null;
	},
	loginTimerFn: function(){
		if(!server.anotherlogin){
			server.connect();
			server.loginTimer = setTimeout(server.loginTimerFn,5000);
		}
		else{
			server.loginTimer = null;
		}
	},
	sendClient: function(){
		server.send(TakProtocol.commands.client("TakWeb-22.04.12"));
		server.send(TakProtocol.commands.protocol(4));
	},
	login: function(){
		this.anotherlogin=false;
		this.connect();
		takConnection.whenOpen(() => {
			const name = $('#login-username').val().replace(/\s/g,"");
			const pass = $('#login-pwd').val();

			server.sendClient();
			this.send(TakProtocol.commands.login(name, pass));
		});
	},
	guestlogin: function(){
		this.anotherlogin=false;
		this.connect();
		takConnection.whenOpen(() => {
			const now=+new Date();
			const tokenexpire=+localStorage["guesttokendecay"];
			let token;
			if(tokenexpire && now<tokenexpire){
				token=localStorage["guesttoken"];
			}
			else{
				token=randomtoken();
				localStorage.setItem("guesttoken",token);
			}
			localStorage.setItem("guesttokendecay",now+3600*1000*4);
			server.sendClient();
			this.send(TakProtocol.commands.guestLogin(token));
		});
	},
	register: function(){
		this.anotherlogin=false;
		this.connect();
		takConnection.whenOpen(() => {
			hideElement("sign-up");
			showElement("loading");
			const name = $('#register-username').val();
			const email = $('#register-email').val();
			const retyped_email = $('#retype-register-email').val();

			if(email !== retyped_email){
				alert("danger","Email addresses don't match");
				hideElement('loading');
				showElement('sign-up');
				return;
			}

			this.send(TakProtocol.commands.register(name, email));
		});
	},
	changepassword: function(curpass, newpass, retypenewpass){
		this.anotherlogin=false;
		this.connect();
		takConnection.whenOpen(() => {
			if(newpass !== retypenewpass){
				alert("danger","Passwords don't match");
			}
			else{
				this.send(TakProtocol.commands.changePassword(curpass, newpass));
			}
		});
	},
	sendresettoken: function(){
		this.anotherlogin=false;
		this.connect();
		takConnection.whenOpen(() => {
			hideElement("send-token");
			showElement('loading');
			const name = $('#resettoken-username').val();
			const email = $('#resettoken-email').val();
			this.send(TakProtocol.commands.sendResetToken(name, email));
		});
	},
	resetpwd: function(){
		this.anotherlogin=false;
		this.connect();
		takConnection.whenOpen(() => {
			const name = $('#resetpwd-username').val();
			const token = $('#resetpwd-token').val();
			const npwd = $('#reset-new-pwd').val();
			const rnpwd = $('#reset-retype-new-pwd').val();
			if(npwd !== rnpwd){
				alert("danger","Passwords don't match");
			}
			else{
				this.send(TakProtocol.commands.resetPassword(name, token, npwd));
			}
		});
	},
	endAwaitedGame: function(message){
		gameData.awaiting_reconnect = false;
		gameData.is_scratch = true;
		gameData.observing = false;
		gameData.id = 0;
		if(is2DBoard){setDisable2DBoard(false);}
		alert("info", message);
	},
	keepalive: function(){
		if(takConnection.state === WebSocket.OPEN){
			server.send(TakProtocol.commands.ping());
		}
	},
	// a line from the server, and its event if it is already parsed
	msg: async function(e, ev = TakProtocol.parse(e.replace(/[\n\r]+$/,""))){
		// moves, clocks and results of a game other than the one on the board
		if("gameId" in ev && ev.gameId !== gameData.id){
			return;
		}
		if(ev.type === "ok"){
			// welcome or ok message from the server nothing to do here
		}
		else if(ev.type === "gameStart"){
			resetGameDataToDefault();
			clearStoredNotation();
			clearNotationMenu();
			localStorage.removeItem("current-game-data");
			console.log("Game Start: " + e);
			document.getElementById("rematch").removeAttribute("disabled");
			document.getElementById("open-game-over").style.display = "none";
			document.getElementById("rematch").style.display = "none";
			document.getElementById("removeSeek").setAttribute("hidden", "true");
			$('#joingame-modal').modal('hide');
			const g = ev.game;
			const p1 = g.white;
			const p2 = g.black;
			const opponent = (p1 === this.myname) ? p2 : p1;
			gameData.id = g.id;
			gameData.opponent = opponent;
			gameData.my_color = ev.myColor;
			gameData.size = g.size;
			gameData.time = g.time;
			gameData.increment = g.increment;
			gameData.incrementScales = g.incrementScales;
			gameData.komi = g.komi;
			gameData.pieces = g.pieces;
			gameData.capstones = g.capstones;
			// 0 or 1: rematch sends them back as they are
			gameData.unrated = +g.unrated;
			gameData.tournament = +g.tournament;
			gameData.triggerMove = g.triggerMove;
			gameData.timeAmount = g.timeAmount;
			gameData.bot = +ev.bot;
			gameData.opening = g.opening;
			gameData.is_scratch = false;
			gameData.observing = false;
			// with the names: switching board rebuilds the game from this, and before the first move it is all there is
			storeNotation(`[Size "${gameData.size}"][Komi "${gameData.komi/2}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]${gameData.opening !== 'swap' ? `[Opening "${gameData.opening}"]` : ''}[Player1 "${p1}"][Player2 "${p2}"]`);
			initBoard();
			loadingGameHistory = true;
			// store the game object in local storage
			localStorage.setItem("current-game-data", JSON.stringify(gameData));
			console.log("Game ID " + gameData.id);

			$("#player-me-name").removeClass("player1-name");
			$("#player-me-name").removeClass("player2-name");
			$("#player-opp-name").removeClass("player1-name");
			$("#player-opp-name").removeClass("player2-name");

			$("#player-me-time").removeClass("player1-time");
			$("#player-me-time").removeClass("player2-time");
			$("#player-opp-time").removeClass("player1-time");
			$("#player-opp-time").removeClass("player2-time");

			$("#player-me").removeClass("selectplayer");
			$("#player-opp").removeClass("selectplayer");

			if(ev.myColor === "white"){
				//I am white
				$("#player-me-name").addClass("player1-name");
				$("#player-opp-name").addClass("player2-name");

				$("#player-me-time").addClass("player1-time");
				$("#player-opp-time").addClass("player2-time");

				$("#player-me-img").addClass("iswhite");
				$("#player-me-img").removeClass("isblack");
				$("#player-opp-img").addClass("isblack");
				$("#player-opp-img").removeClass("iswhite");

				$("#player-me").addClass("selectplayer");
			}
			else{
				//I am black
				$("#player-me-name").addClass("player2-name");
				$("#player-opp-name").addClass("player1-name");

				$("#player-me-time").addClass("player2-time");
				$("#player-opp-time").addClass("player1-time");

				$("#player-me-img").removeClass("iswhite");
				$("#player-me-img").addClass("isblack");
				$("#player-opp-img").removeClass("isblack");
				$("#player-opp-img").addClass("iswhite");

				$("#player-opp").addClass("selectplayer");
			}

			$(".player1-name:first").html(p1);
			$(".player2-name:first").html(p2);
			document.title = "Tak: " + p1 + " vs " + p2;

			const time = gameData.time;
			settimers(time * 1000, time * 1000);

			// Forward player names + initial clock values to the PTN Ninja iframe.
			// Live ticking is enabled once the first Time message arrives.
			if(is2DBoard){
				set2DBoard(`[Size "${gameData.size}"][Komi "${gameData.komi/2}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]${gameData.opening !== 'swap' ? `[Opening "${gameData.opening}"]` : ''}[Player1 "${p1}"][Player2 "${p2}"]`);
				set2DTimerLive(false);
				set2DGameTime({
					time1: time * 1000,
					time2: time * 1000,
					timerTurn: 1
				});
			}

			const opponentname = ev.myColor === "white" ? p2 : p1;
			chathandler.createRoom("priv-" + opponentname);
			chathandler.selectRoom("priv-" + opponentname);
			gameData.chatRoom = "priv-" + opponentname;
			chathandler.insertGameSeparator(gameData.chatRoom, gameData.id);

			document.getElementById("chime-sound").currentTime = 0;
			document.getElementById("chime-sound").play();

			document.getElementById("createSeek").setAttribute("disabled", "disabled");
			document.getElementById("removeSeek").setAttribute("disabled", "disabled");
		}
		else if(ev.type === "observe"){
			resetGameDataToDefault();
			clearStoredNotation();
			clearNotationMenu();
			const g = ev.game;
			const p1 = g.white;
			const p2 = g.black;
			gameData.id = g.id;
			gameData.opponent = "";
			gameData.my_color = "white";
			gameData.size = g.size;
			gameData.time = g.time;
			gameData.increment = g.increment;
			gameData.incrementScales = g.incrementScales;
			gameData.komi = g.komi;
			gameData.pieces = g.pieces;
			gameData.capstones = g.capstones;
			gameData.unrated = +g.unrated;
			gameData.tournament = +g.tournament;
			gameData.triggerMove = g.triggerMove;
			gameData.timeAmount = g.timeAmount;
			gameData.opening = g.opening;
			gameData.bot = 1;
			gameData.observing = true;
			gameData.is_scratch = false;
			gameData.chatRoom = "room-" + [p1, p2].sort().join("-");
			chathandler.insertGameSeparator(gameData.chatRoom, gameData.id);
			storeNotation(`[Size "${gameData.size}"][Komi "${gameData.komi/2}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]${gameData.opening !== 'swap' ? `[Opening "${gameData.opening}"]` : ''}[Player1 "${p1}"][Player2 "${p2}"]`);
			initBoard();
			loadingGameHistory = true;
			if(is2DBoard){
				setDisable2DBoard(true);
			}
			$(".player1-name:first").html(p1);
			$(".player2-name:first").html(p2);
			document.title = "Tak: " + p1 + " vs " + p2;
			document.getElementById('rematch').style.display = "none";
			const time = g.time;
			settimers(time * 1000, time * 1000);

			// Forward player names + initial clock values to the PTN Ninja iframe.
			if(is2DBoard){
				set2DBoard(`[Size "${gameData.size}"][Komi "${gameData.komi/2}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]${gameData.opening !== 'swap' ? `[Opening "${gameData.opening}"]` : ''}[Player1 "${p1}"][Player2 "${p2}"]`);
				set2DTimerLive(false);
				set2DGameTime({
					time1: time * 1000,
					time2: time * 1000,
					timerTurn: 1
				});
			}
		}
		else if(ev.type === "gameListAdd" || ev.type === "gameListRemove" || ev.type === "seekAdded" || ev.type === "seekRemoved"){
			// the lobby store lists these (src/features/lobby)
		}
		else if(ev.type === "place" || ev.type === "spread"){
			if(isSwitchingBoardMode){
				pendingServerMoves.push(ev);
			}
			else{
				this.processGameMove(ev);
			}
		}
		else if(ev.type === "clock"){
			loadingGameHistory = false;
			lastWt = ev.white;
			lastBt = ev.black;

			lastTimeUpdate = invarianttime();
			startTime(true);
			forward2DGameTime(ev.white, ev.black);
		}
		else if(ev.type === "undoRequested"){
			alert("info", "Your opponent requests to undo the last move");
			$("#undo").toggleClass("opp-requested-undo request-undo");
		}
		else if(ev.type === "undoRemoved"){
			alert("info", "Your opponent removes undo request");
			$("#undo").toggleClass("opp-requested-undo request-undo");
		}
		else if(ev.type === "undone"){
			undoMove();
			alert("info", "The last move has been undone");
			$("#undo").removeClass("i-requested-undo").removeClass("opp-requested-undo").addClass("request-undo");
		}
		else if(ev.type === "drawOffered"){
			$("#draw").toggleClass("opp-offered-draw offer-draw");
			alert("info", "Draw is offered by your opponent");
		}
		else if(ev.type === "drawRemoved"){
			$("#draw").removeClass("i-offered-draw").removeClass("opp-offered-draw").addClass("offer-draw");
			alert("info", "Draw offer is taken back by your opponent");
		}
		else if(ev.type === "timeGiven"){
			const seconds = Math.round(ev.ms / 1000);
			if(ev.to === gameData.my_color){
				alert("info", "Your opponent gave you " + seconds + " seconds");
			}
			else{
				alert("info", "You gave your opponent " + seconds + " seconds");
			}
		}
		else if(ev.type === "gameOver"){
			gameData.result = ev.result;
			if(!gameData.is_scratch && gameData.chatRoom){
				chathandler.insertTimeMarker(gameData.chatRoom);
				if(gameData.lastMoveLabel !== gameData.lastShownMoveLabel && gameData.lastMoveLabel){
					chathandler.insertMoveMarker(gameData.chatRoom, gameData.lastMoveLabel);
					gameData.lastShownMoveLabel = gameData.lastMoveLabel;
				}
				chathandler.insertMoveMarker(gameData.chatRoom, gameData.result);
			}
			stopTime();
			if(is2DBoard){
				set2DTimerLive(false);
			}
			document.title = "Play Tak";
			if(!is2DBoard || !gameData.is_game_end){
				// Wait for animation to complete before showing game-over dialog
				animation.whenComplete(function(){
					handleGameOverState();
					gameOver();
					$("#draw").removeClass("i-offered-draw").removeClass("opp-offered-draw");
				});
			}
			server.newSeek = false;
			document.getElementById('createSeek').removeAttribute("disabled");
			document.getElementById("removeSeek").setAttribute("hidden", "true");
		}
		else if(ev.type === "abandoned"){
			document.title = "Play Tak";

			if(gameData.my_color === "white"){
				gameData.result = "1-0";
			}
			else{
				gameData.result = "0-1";
			}

			const msg = "Game abandoned by " + ev.player + "." + (gameData.observing ? "" : " You win!");

			if(!gameData.is_scratch && gameData.chatRoom){
				if(gameData.lastMoveLabel !== gameData.lastShownMoveLabel && gameData.lastMoveLabel){
					chathandler.insertMoveMarker(gameData.chatRoom, gameData.lastMoveLabel);
					gameData.lastShownMoveLabel = gameData.lastMoveLabel;
				}
				chathandler.insertMoveMarker(gameData.chatRoom, gameData.result);
				chathandler.insertTimeMarker(gameData.chatRoom);
			}
			stopTime();
			if(is2DBoard){
				set2DTimerLive(false);
			}

			// Wait for animation to complete before showing game-over dialog
			animation.whenComplete(function(){
				$("#gameoveralert-text").html(msg);
				$("#gameoveralert").modal("show");
				gameOver();
			});
		}
		else if(ev.type === "loginPrompt"){
			server.stopLoginTimer();
			clearInterval(this.timeoutvar);
			this.timeoutvar = setInterval(this.keepalive, 10000);
			if(localStorage.getItem("keeploggedin") === "true" && this.tries < 3){
				const uname = localStorage.getItem("usr");
				const token = localStorage.getItem("token");
				server.sendClient();
				server.send(TakProtocol.commands.login(uname, token));
				this.tries++;
			}
			else{
				localStorage.removeItem("keeploggedin");
				localStorage.removeItem("usr");
				localStorage.removeItem("token");
				localStorage.removeItem("isLoggedIn");
				resetToLoginState();
			}
		}
		//Registered ...
		else if(ev.type === "registered"){
			alert("success", "You're registered! Check mail for password");
			hideElement("loading");
			hideElement("sign-up");
			hideElement("hero-actions");
			showElement("landing-login");
		}
		// Registration Error
		else if(ev.type === "registrationError"){
			console.error("Registration Error: ", ev.text);
			alert("danger", ev.text);
			hideElement("loading");
			hideElement("hero-actions");
			showElement("sign-up");
		}
		else if(ev.type === "resetTokenError"){
			alert("danger", ev.text);
			hideElement("loading");
			hideElement("hero-actions");
			showElement("send-token");
		}
		//Authentication failure
		else if(ev.type === "authenticationFailure"){
			localStorage.removeItem("keeploggedin");
			localStorage.removeItem("usr");
			localStorage.removeItem("token");
			showElement("login-error");
			alert("danger", "Authentication failure");
		}
		else if(ev.type === "wrongPassword"){
			showElement("login-error");
		}
		//You're already logged in
		else if(ev.type === "alreadyLoggedIn"){
			alert("warning", "You're already logged in from another window");
			takConnection.close();
		}
		//Welcome kaka!
		else if(ev.type === "welcome"){
			this.tries = 0;
			hideElement("loading");
			setLoggedInState();
			// Guest logging back in
			if(localStorage.getItem("guesttoken") && !localStorage.getItem("usr")){
				hideElement("landing");
			}
			else if(localStorage.getItem("isLoggedIn")){
				// Logged in user
				setLoggedInState();
			}
			else{
				hideElement("landing");
			}

			this.myname = ev.name;
			server.updateplayerinfo();
			alert("success", "You're logged in, " + this.myname + "!");
			document.title = "Play Tak";
			server.loggedin = true;
			// your own game is replayed by the server on login; a watched one has to be asked for
			if(gameData.awaiting_reconnect && gameData.observing){
				this.send(TakProtocol.commands.observe(gameData.id));
			}
			this.updatePlayerRatingInfo(await getPlayersRating(this.myname));
			const rem = $("#keeploggedin").is(":checked");
			if(rem === true && !this.myname.startsWith("Guest")){
				const name = $("#login-username").val();
				const token = $("#login-pwd").val();

				localStorage.setItem("keeploggedin", "true");
				localStorage.setItem("usr", name);
				localStorage.setItem("token", token);
			}
			hideElement("login-error");
			localStorage.setItem("isLoggedIn", true);
		}
		else if(ev.type === "passwordChanged"){
			$("#settings-modal").modal("hide");
			alert("success", "Password changed!");
		}
		else if(ev.type === "message"){
			if(ev.text.includes("You've logged in from another window. Disconnecting")){
				server.anotherlogin = true;
			}

			if(ev.text === 'Your game is resumed'){
				if(is2DBoard && checkIfMyMove()){
					setDisable2DBoard(false);
				}
			}

			alert("info", "Server says: " + ev.text);
		}
		else if(ev.type === "error"){
			alert("danger", "Server says: " + ev.text);
		}
		else if(ev.type === "shout"){
			chathandler.received("global", "", ev.player, ev.text);
		}
		else if(ev.type === "shoutRoom"){
			chathandler.received("room", ev.room, ev.player, ev.text);
		}
		else if(ev.type === "tell"){
			chathandler.received("priv", ev.player, ev.player, ev.text);
		}
		else if(ev.type === "told"){
			chathandler.received("priv", ev.player, this.myname, ev.text);
		}
		else if(ev.type === "cmdReply"){
			// nothing shows these
		}
		else if(ev.type === "sudoReply"){
			chathandler.received("admin", "admin", ">", ev.text);
		}
		// accept rematch
		else if(ev.type === "acceptRematch"){
			this.acceptseek(ev.seekId);
		}
		else if(ev.type === "rematchCreated"){
			alert("info", "Rematch seek created!");
		}
		//Online count
		else if(ev.type === "online"){
			// the servers replay a returning player's game before the Online count, so it is gone
			// shortcut: on Java an Online broadcast could slip in between Welcome and the replay; check the game id with the server if that shows up
			if(server.loggedin && gameData.awaiting_reconnect && !gameData.observing){
				server.endAwaitedGame("Your game ended while you were disconnected");
			}
		}
		// the Observe sent after a reconnect found no such game
		else if(ev.type === "nok" && gameData.awaiting_reconnect && gameData.observing){
			server.endAwaitedGame("The game you were watching has ended");
		}
		else if(ev.type === "onlinePlayers"){
			document.getElementById("onlineplayers").style.display = "block";
		}
		//Reset token sent
		else if(ev.type === "resetTokenSent"){
			hideElement("loading");
			showElement("forgot-password");
			hideElement("send-token");
			showElement("reset-password");
		}
		//Wrong token
		else if(ev.type === "wrongToken"){
			alert("danger", "Wrong token. Try again");
		}
		//Password is changed
		else if(ev.type === "passwordReset"){
			alert("danger", "Password changed. Login with your new password.");
			hideElement("reset-password");
			hideElement("forgot-password");
			showElement("landing-login");
		}
		else if(ev.type === "joinedRoom"){
			const id = "room-" + ev.room;
			chathandler.createRoom(id);
			chathandler.selectRoom(id);
		}
		else if(ev.type === "isMod"){
			chathandler.createRoom("admin-admin");
		}
		else{
			console.error("Unknown message from server: " + e);
		}
	},
	updateplayerinfo: function(){
		playtakLobby.setMe(this.myname);
		document.getElementById("player-name").innerText = this.myname || "";
		// if myname starts with guest then return
		if(this.myname && this.myname.startsWith("Guest")){
			return;
		}
		document.getElementById("playerinfo").href="ratings.html"+(this.myname?"#"+this.myname:"");
	},
	updatePlayerRatingInfo: function(rating){
		this.myRating = rating;
		playtakLobby.setMyRating(rating);
		document.getElementById("player-rating").innerText = `(${rating || 'ratings'})`;
	},
	challengePlayer: function(player){
		// close online player modal
		$('#online-players-modal').modal('hide');
		// open new game modal
		$('#creategamemodal').modal('show');
		// set the opponent name in the new game modal
		document.getElementById("opname").value = player;
	},
	messagePlayer: function(player){
		// close online player modal
		$('#online-players-modal').modal('hide');
		// force shwo the chat panel
		adjustsidemenu(null, "show");
		const id="priv-" + player;
		chathandler.createRoom(id);
		chathandler.selectRoom(id);
	},
	chat: function(type,name,msg){
		if(type === 'global'){this.send(TakProtocol.commands.shout(msg));}
		else if(type == 'room'){this.send(TakProtocol.commands.shoutRoom(name, msg));}
		else if(type === 'priv'){this.send(TakProtocol.commands.tell(name, msg));}
		else if(type === 'admin'){this.send(msg);}
		else{console.log('undefined chat type');}
	},
	leaveroom: function(room){
		this.send(TakProtocol.commands.leaveRoom(room));
	},
	send: function(e){
		if(takConnection.send(e)){
			waitforreply();
		}
		else{
			this.error("You are not logged on to the server");
		}
	},
	error: function(e){
		alert("danger",e);
	},
	seek: function(){
		// check if user already has an active seek
		if(server.newSeek){
			return;
		}
		// check form validity
		if(document.forms["create-game-form"].reportValidity() === false){
			alert("danger", "Please fill in all required fields before creating a seek.");
			return;
		}
		const game = {
			size: document.getElementById("boardsize").value,
			time: document.getElementById("timeselect").value,
			increment: document.getElementById("incselect").value,
			color: document.getElementById("colorselect").value,
			komi: document.getElementById("komiselect").value,
			pieces: document.getElementById("piececount").value,
			capstones: document.getElementById("capcount").value,
			type: document.getElementById("gametype").value,
			trigger_move: document.getElementById("triggerMove").value,
			time_amount: document.getElementById("timeAmount").value,
			opening: document.getElementById("openingselect").value
		};
		// save the current game seetings to local storage
		localStorage.setItem("current-game-settings", JSON.stringify(game));
		const incParsed = parseIncrementValue(game.increment);
		this.send(TakProtocol.commands.seek({
			size: Number(game.size),
			time: Number(game.time),
			increment: Number(incParsed.increment),
			incrementScales: incParsed.increment_scales,
			color: game.color,
			komi: Number(game.komi),
			pieces: Number(game.pieces),
			capstones: Number(game.capstones),
			unrated: game.type == 2,
			tournament: game.type == 1,
			triggerMove: Number(game.trigger_move) || 0,
			timeAmount: Number(game.time_amount) || 0,
			opening: game.opening,
			opponent: document.getElementById("opname").value.replace(/[^A-Za-z0-9_]/g,"")
		}));
		$('#creategamemodal').modal('hide');
		server.newSeek = true;
		document.getElementById('createSeek').setAttribute("disabled", "disabled");
		document.getElementById("removeSeek").removeAttribute("hidden");
	},
	removeseek: function(){
		this.send(TakProtocol.commands.removeSeek());
		$('#creategamemodal').modal('hide');
		document.getElementById('createSeek').removeAttribute("disabled");
		document.getElementById("rematch").removeAttribute("disabled");
		document.getElementById("removeSeek").setAttribute("hidden", "true");
		// remove seek state
		server.newSeek = false;
	},
	draw: function(){
		if(gameData.is_scratch){return;}
		else if(gameData.observing){return;}

		if($('#draw').hasClass("offer-draw")){//offer
			$('#draw').toggleClass('i-offered-draw offer-draw');
			this.send(TakProtocol.commands.offerDraw(gameData.id));
		}
		else if($('#draw').hasClass("i-offered-draw")){//remove offer
			$('#draw').toggleClass('i-offered-draw offer-draw');
			this.send(TakProtocol.commands.removeDraw(gameData.id));
		}
		else{//accept the offer
			$('#draw').removeClass('i-offered-draw').removeClass('opp-offered-draw').addClass('offer-draw');
			this.send(TakProtocol.commands.offerDraw(gameData.id));
		}
	},
	undo: function(){
		if(gameData.observing){return;}

		if($('#undo').hasClass('request-undo')){//request undo
			this.send(TakProtocol.commands.requestUndo(gameData.id));
			$('#undo').toggleClass('request-undo i-requested-undo');
			alert('info','Undo request sent');
		}
		else if($('#undo').hasClass('opp-requested-undo')){//accept request
			this.send(TakProtocol.commands.requestUndo(gameData.id));
			$('#undo').toggleClass('request-undo opp-requested-undo');
		}
		else if($('#undo').hasClass('i-requested-undo')){//remove request
			this.send(TakProtocol.commands.removeUndo(gameData.id));
			$('#undo').toggleClass('request-undo i-requested-undo');
			alert('info','Undo request removed');
		}
	},
	resign: function(){
		if(gameData.is_scratch){return;}
		else if(gameData.observing){return;}

		this.send(TakProtocol.commands.resign(gameData.id));
	},
	giveTime: function(){
		if(gameData.is_scratch){return;}
		else if(gameData.observing){return;}

		this.send(TakProtocol.commands.giveTime(gameData.id));
	},
	acceptseek: function(e, skipDebounce){
		if(!skipDebounce && playtakLobby.seeksChangedAt+800>Date.now()){
			return;
		}
		this.send(TakProtocol.commands.accept(e));
		$('#joingame-modal').modal('hide');
		$('#game-over-modal').modal('hide');
		document.getElementById('createSeek').removeAttribute("disabled");
		document.getElementById("removeSeek").setAttribute("hidden", "true");
		document.getElementById("open-game-over").style.display = "none";
		// remove disabled on create button
		document.getElementById("createSeek").removeAttribute("disabled");
		document.getElementById("removeSeek").setAttribute("hidden", "true");
	},
	unobserve: function(){
		if(gameData.id !== 0 && gameData.id !== null){this.send(TakProtocol.commands.unobserve(gameData.id));}
	},
	observegame: function(game){
		document.getElementById("open-game-over").style.display = "none";
		document.getElementById("rematch").removeAttribute("disabled");
		$('#watchgame-modal').modal('hide');
		if((gameData.observing === false && gameData.is_scratch === false)){ //don't observe game while playing another
			alert("danger", "You are already playing a game. Please finish it before observing another game.");
			return;
		}
		if(game.id === gameData.id){
			alert("danger", "You are already observing this game.");
			return;
		}
		this.unobserve();
		this.send(TakProtocol.commands.observe(game.id));
		const players=[game.white,game.black];
		players.sort();
		this.send(TakProtocol.commands.joinRoom(players.join("-")));
	},
	rematch: function(){
		// send a request to the server to start a rematch
		//check the locall storage for the gameobject
		const localGameData = localStorage.getItem("current-game-data");
		if(localGameData){
			const game = JSON.parse(localGameData);
			// check the seek list for a rematch seek from the opponent targeted at us
			const seek = playtakLobby.seeks.find(seek => seek.player.toLowerCase() === game.opponent.toLowerCase() && seek.opponent?.toLowerCase() === this.myname.toLowerCase() && seek.size === Number(game.size));
			if(seek){
				this.acceptseek(seek.id, true);
				return;
			}
			// swap the player color for the new seek
			this.send(TakProtocol.commands.rematch(game.id, {
				size: game.size,
				time: game.time,
				increment: game.increment,
				incrementScales: game.incrementScales,
				color: game.my_color === "black" ? "W" : "B",
				komi: game.komi,
				pieces: game.pieces,
				capstones: game.capstones,
				unrated: !!game.unrated,
				tournament: !!game.tournament,
				triggerMove: game.triggerMove,
				timeAmount: game.timeAmount,
				opening: game.opening,
				opponent: game.opponent
			}));
			document.getElementById("rematch").setAttribute("disabled", "disabled");
			document.getElementById('createSeek').setAttribute("disabled", "disabled");
			document.getElementById("removeSeek").setAttribute("hidden", "true");
		}
		else{
			alert("danger", "No previous game found for rematch.");
		}
	}
};
