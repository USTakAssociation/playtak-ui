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

function decode_utf8(ar){
	let a;
	let out="";
	let intermediate=0;
	let missing=0;
	for(a=0;a<ar.length;a++){
		const code=ar[a];
		if(missing==0){
			if(code<128){
				out+=String.fromCharCode(code);
			}
			else if(code>=192){
				if(code<224){
					intermediate=code-192;
					missing=1;
				}
				else if(code<240){
					intermediate=code-224;
					missing=2;
				}
				else if(code<248){
					intermediate=code-240;
					missing=3;
				}
				else{
					out+="?";
				}
			}
			else{
				out+="?";
			}
		}
		else{
			if(code<128 || code>=192){
				missing=0;
				out+="?";
			}
			else{
				intermediate=intermediate*64+code-128;
				missing--;
				if(missing==0){
					if(intermediate<0x10000){
						out+=String.fromCharCode(intermediate);
					}
					else{
						intermediate -= 0x10000;
						out+=String.fromCharCode((intermediate >> 10) + 0xD800,(intermediate % 0x400) + 0xDC00);
					}
				}
			}
		}
	}
	return out;
}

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
	connection: null,
	timeoutvar: null,
	myname: null,
	myRating: 0,
	tries: 0,
	timervar: null,
	lastTimeUpdate: null,
	anotherlogin: false,
	loggedin: false,
	seekslist: [],
	gameslist: [],
	onlinePlayers: [],
	changeseektime: 0,
	// ids of seeks announced but not yet listed: the list waits for the player's rating
	seeksAwaitingRating: new Set(),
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
					if(localStorage.getItem('2d-animations') === 'true'){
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
					if(localStorage.getItem('2d-animations') === 'true'){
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
		if(this.connection && this.connection.readyState>1){
			this.connection = null;
		}
		if(this.anotherlogin){
			return;
		}
		if(!this.connection){
			let proto = 'wss://';
			let url = window.location.host + '/ws';
			if(window.location.hostname==="localhost" || window.location.hostname==="127.0.0.1" || window.location.hostname.indexOf("192.168.")==0){
				proto = 'ws://';
				url=window.location.hostname+":9999" + '/ws';
				// uncomment to play locally against the live server
				//url = "www.playtak.com:9999/ws";
			}
			this.connection = new WebSocket(proto+url,"binary");
			this.connection.onerror = function(e){
				// Browsers hide WebSocket failure details on purpose; the close event below has the code.
				console.error("Connection error on " + e.target.url + " (readyState " + e.target.readyState + ")");
			};
			this.connection.onmessage = function(e){
				const blob = e.data;
				const reader = new FileReader();
				reader.onload = function(event){
					const ui8a=new Uint8Array(reader.result);
					const res_text=decode_utf8(ui8a);
					server.msg(res_text);
				};
				reader.readAsArrayBuffer(blob);
				gotreply();
			};
			this.connection.onclose = function(e){
				console.warn("Connection closed: code=" + e.code + " reason=" + (e.reason || "(none)") + " wasClean=" + e.wasClean);
				gotreply(); // no reply can come on a closed socket; stop the "Server unresponsive" alert
				server.loggedin=false;
				resetToLoginState();
				document.getElementById("onlineplayers").style.display = "none";
				document.getElementById("onlineplayersbadge").innerHTML = "0";
				document.getElementById("seekcount").innerHTML = "0";
				document.getElementById("seekcountbot").innerHTML = "0";
				document.getElementById("gamecount").innerHTML = "0";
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
				server.seekslist=[];
				server.seeksAwaitingRating.clear();
				server.gameslist=[];
				server.clearGamesList();
				server.rendeerseekslist();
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
			};
		}
	},
	logout: function(){
		localStorage.removeItem('keeploggedin');
		localStorage.removeItem('usr');
		localStorage.removeItem('token');
		localStorage.removeItem('isLoggedIn');
		localStorage.removeItem("guesttoken");
		localStorage.removeItem("guesttokendecay");
		this.seekslist = [];
		this.gameslist = [];
		this.myname = null;
		this.myRating = 0;
		document.getElementById("removeSeek").removeAttribute("disabled");
		document.getElementById("createSeek").removeAttribute("disabled");
		resetToLoginState();
		if(this.connection){
			this.connection.close();
			alert("info","Disconnnecting from server....");
			this.connection=null;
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
		if(this.connection.readyState==0){
			this.connection.onopen=function(){server.login();};
		}
		else if(this.connection.readyState==1){
			const name = $('#login-username').val().replace(/\s/g,"");
			const pass = $('#login-pwd').val();

			server.sendClient();
			this.send(TakProtocol.commands.login(name, pass));
		}
	},
	guestlogin: function(){
		this.anotherlogin=false;
		this.connect();
		if(this.connection.readyState==0){
			this.connection.onopen=function(){server.guestlogin();};
		}
		else if(this.connection.readyState==1){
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
		}
	},
	register: function(){
		this.anotherlogin=false;
		this.connect();
		if(this.connection.readyState==0){
			this.connection.onopen=function(){server.register();};
		}
		else if(this.connection.readyState==1){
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
		}
	},
	changepassword: function(){
		this.anotherlogin=false;
		this.connect();
		if(this.connection.readyState==0){
			this.connection.onopen=function(){server.changepassword();};
		}
		else if(this.connection.readyState==1){
			const curpass = $('#cur-pwd').val();
			const newpass = $('#new-pwd').val();
			const retypenewpass = $('#retype-new-pwd').val();

			if(newpass !== retypenewpass){
				alert("danger","Passwords don't match");
			}
			else{
				this.send(TakProtocol.commands.changePassword(curpass, newpass));
			}
		}
	},
	sendresettoken: function(){
		this.anotherlogin=false;
		this.connect();
		if(this.connection.readyState==0){
			this.connection.onopen=function(){server.sendresettoken();};
		}
		else if(this.connection.readyState==1){
			hideElement("send-token");
			showElement('loading');
			const name = $('#resettoken-username').val();
			const email = $('#resettoken-email').val();
			this.send(TakProtocol.commands.sendResetToken(name, email));
		}
	},
	resetpwd: function(){
		this.anotherlogin=false;
		this.connect();
		if(this.connection.readyState==0){
			this.connection.onopen=function(){server.resetpwd();};
		}
		else if(this.connection.readyState==1){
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
		}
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
		if(server.connection && server.connection.readyState === 1){//open connection
			server.send(TakProtocol.commands.ping());
		}
	},
	msg: async function(e){
		e = e.replace(/[\n\r]+$/,"");
		const ev = TakProtocol.parse(e);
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
			chathandler.createRoom("priv-" + opponentname, "<b>" + opponentname + "</b>");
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
		else if(ev.type === "gameListAdd"){
			const g = ev.game;
			const game = {
				id: g.id,
				time: g.time,
				increment: g.increment,
				incrementScales: g.incrementScales,
				player1: g.white,
				player2: g.black,
				size: g.size,
				komi: g.komi,
				pieces: g.pieces,
				capstones: g.capstones,
				unrated: g.unrated,
				tournament: g.tournament,
				triggerMove: String(g.triggerMove),
				// minutes
				timeAmount: g.timeAmount / 60,
				opening: g.opening
			};
			this.gameslist.push(game);
			this.addGameToWatchList(game);
		}
		else if(ev.type === "gameListRemove"){
			const id = ev.id;
			const index = this.gameslist.findIndex(game => game.id === id);
			if(index !== -1){
				this.gameslist.splice(index, 1);
			}
			this.removeGameFromWatchList(id);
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
			this.connection.close();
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
			chathandler.received("admin", "admin", "&gt;", ev.text);
		}
		else if(ev.type === "seekAdded"){
			const s = ev.seek;
			this.seeksAwaitingRating.add(s.id);
			let playerRating = await getPlayersRating(s.player);
			// removed while the rating loaded
			if(!this.seeksAwaitingRating.delete(s.id)){
				return;
			}
			// the seek list renders these forms: "5x5", strings for the extra-time rule and the flags
			this.seekslist.push({
				id: s.id,
				player: s.player,
				size: s.size + "x" + s.size,
				time: s.time,
				increment: s.increment,
				increment_scales: s.incrementScales,
				color: s.color,
				komi: s.komi,
				pieces: s.pieces,
				capstones: s.capstones,
				unrated: s.unrated,
				tournament: s.tournament,
				trigger_move: String(s.triggerMove),
				time_amount: (s.timeAmount / 60).toString(),
				opponent: s.opponent ?? "0",
				bot: s.bot ? "1" : "0",
				opening: s.opening,
				player_rating: playerRating
			});
			this.rendeerseekslist();
		}
		else if(ev.type === "seekRemoved"){
			const id = ev.id;
			this.seeksAwaitingRating.delete(id);
			const newseekslist = [];
			for(let a = 0; a < this.seekslist.length; a++){
				if(id != this.seekslist[a].id){
					newseekslist.push(this.seekslist[a]);
				}
			}
			this.seekslist = newseekslist;
			this.rendeerseekslist();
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
			this.onlinePlayers = ev.players;
			document.getElementById("onlineplayers").style.display = "block";
			document.getElementById("onlineplayersbadge").innerHTML = this.onlinePlayers.length;
			this.renderOnlinePlayers();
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
			const roomname = ev.room;
			const players = roomname.split("-");
			const id = "room-" + roomname;
			if(players.length == 2){
				chathandler.createRoom(id, "<div><b>" + players[0] + "</b> vs <b>" + players[1] + "</b></div>");
			}
			else{
				chathandler.createRoom(id, roomname);
			}
			chathandler.selectRoom(id);
		}
		else if(ev.type === "isMod"){
			chathandler.createRoom("admin-admin", "<b>Moderate Tak</b>");
		}
		else{
			console.error("Unknown message from server: " + e);
		}
	},
	updateplayerinfo: function(){
		document.getElementById("player-name").innerText = this.myname || "";
		// if myname starts with guest then return
		if(this.myname && this.myname.startsWith("Guest")){
			return;
		}
		document.getElementById("playerinfo").href="ratings.html"+(this.myname?"#"+this.myname:"");
	},
	updatePlayerRatingInfo: function(rating){
		this.myRating = rating;
		document.getElementById("player-rating").innerText = `(${rating || 'ratings'})`;
	},
	clearGamesList: function(){
		const listtable = document.getElementById("gamelist");
		listtable.innerHTML = "";
		this.gameslist = [];
		document.getElementById("gamecount").innerHTML = this.gameslist.length;
	},
	addGameToWatchList: async function(game){
		if(!game || !game.id){return;}
		const p1 = game.player1;
		let p1Rating = await getPlayersRating(p1);
		if(!p1Rating){
			p1Rating = "";
		}
		const p2 = game.player2;
		let p2Rating = await getPlayersRating(p2);
		if(!p2Rating){
			p2Rating = "";
		}
		// removed while the ratings loaded
		if(!this.gameslist.includes(game)){
			return;
		}
		let gameType = "";
		let gameTypeText = "";
		if(!game.unrated && !game.tournament){
			gameType = "Normal";
			gameTypeText = "Normal game";
		}
		else if(game.unrated && !game.tournament){
			gameType = "Unrated";
			gameTypeText = "Unrated game";
		}
		else if(!game.unrated && game.tournament){
			gameType = "Tournament";
			gameTypeText = "Tournament game";
		}
		const players = document.createElement("button");
		players.className = "btn btn-transparent";
		players.setAttribute("data-toggle", "tooltip");
		players.setAttribute("title", "Watch game");
		// one .watch-player per player, each kept on one line; phones stack them and shorten long names
		let p1Element = `<span class="watch-player"><span data-toggle="tooltip" title="rating">${p1Rating}</span> <span class="playernamegame" title="${p1}">${p1}</span></span>`;
		let p2Element = `<span class="watch-player">vs <span class="playernamegame" title="${p2}">${p2}</span> <span data-toggle="tooltip" title="rating">${p2Rating}</span></span>`;
		players.innerHTML = p1Element + " " + p2Element;
		const actionButton = document.createElement("button");
		actionButton.className = "btn btn-transparent";
		actionButton.innerHTML = watchIcon;
		const row = $('<tr/>').attr("id", "game-" + game.id).addClass('game'+game.id).appendTo($('#gamelist'));
		$('<td/>').append(actionButton).attr("data-toggle", "tooltip").attr("title", "Watch game").click(game,function(ev){server.observegame(ev.data);}).appendTo(row);
		$('<td/>').addClass("watch-players").append(players).click(game,function(ev){server.observegame(ev.data);}).appendTo(row);
		// game details
		$('<td/>').append("<span class='badge'>"+game.size+"x"+game.size+"</span>").appendTo(row);
		// shared rule values, reused by the Rules cell and the mobile detail menu
		const stdPieces = [0,0,0,10,15,21,30,40,50][game.size];
		const stdCaps = [0,0,0,0,0,1,1,2,2][game.size];
		const piecesVary = (game.pieces !== stdPieces || game.capstones !== stdCaps);
		const komiText = Math.floor(game.komi/2) + (game.komi&1 ? ".5" : "");
		const gameOpeningFull = game.opening === "double black stack" ? "Double Black Stack" : "Single Swap";
		const timeText = formatTimeControl(game.time, game.increment, game.incrementScales);
		const hasExtra = (Number(game.triggerMove) > 0 && Number(game.timeAmount) > 0);
		const extraText = formatExtraTime(game.timeAmount, game.triggerMove);
		// Time: base time + increment (playtak-games style); extra time on a 2nd line
		$('<td/>').append(timeText + (hasExtra ? "<br>" + extraText : "")).addClass("time-rule").attr("data-toggle", "tooltip").attr("title", game.incrementScales ? "Time (minutes) and increment (seconds). n is the current move number" : "Time (minutes) and increment (seconds)").appendTo(row);
		// Rules: consolidated komi / pieces / opening (see the seek list for details).
		const rulesLines = [];
		const rulesTips = [];
		if(game.komi > 0){
			rulesLines.push("Komi: " + komiText);
			rulesTips.push("Komi: if the game ends without a road, Black adds this to their flat count.");
		}
		if(piecesVary){
			rulesLines.push("Pieces: " + game.pieces + "/" + game.capstones);
			rulesTips.push("Pieces: the number of stones/capstones each player has.");
		}
		if(game.opening && game.opening !== "swap"){
			rulesLines.push(gameOpeningFull);
			rulesTips.push("Double Black Stack: White opens by placing a stack of two black flats.");
		}
		const rulesCell = $('<td/>').append(rulesLines.join("<br>")).addClass("rules-col rules-rule");
		if(rulesTips.length){
			rulesCell.attr("data-toggle", "tooltip").attr("data-html", "true").attr("title", rulesTips.join("<br>"));
		}
		rulesCell.appendTo(row);
		$('<td/>').append(gameType).addClass("hide-sm").attr("data-toggle", "tooltip").attr("title", gameTypeText).appendTo(row);

		const dropdownButton = document.createElement("button");
		dropdownButton.className = "btn btn-transparent dropdown-toggle";
		dropdownButton.innerHTML = ellipsisIcon;
		dropdownButton.setAttribute("data-toggle", "dropdown");
		dropdownButton.setAttribute("aria-haspopup", "true");
		dropdownButton.setAttribute("aria-expanded", "false");
		// set the button id to the game id
		dropdownButton.id = "game-" + game.id;
		const dropdownMenu = document.createElement("div");
		dropdownMenu.className = "dropdown-menu";
		dropdownMenu.id = "game-" + game.id + "-menu";
		// aria-label by
		dropdownMenu.setAttribute("aria-labelledby", "game-" + game.id);
		// Detail menu items, revealed as their column drops out at narrower widths.
		const addMenuItem = function(html, cls){
			const item = document.createElement("span");
			item.className = "dropdown-item" + (cls ? " " + cls : "");
			if(cls){ item.style.display = "none"; }
			item.innerHTML = html;
			dropdownMenu.appendChild(item);
		};
		// Time control mirrors the Time column; extra time follows it when set.
		addMenuItem(`<strong>Time Control:</strong> ${timeText}`, "time-rule-menu");
		if(hasExtra){ addMenuItem(`<strong>Extra Time:</strong> ${extraText}`, "time-rule-menu"); }
		// Rules detail, shown only when the Rules column is hidden.
		if(game.komi > 0){ addMenuItem(`<strong>Komi:</strong> ${komiText}`, "rules-rule-menu"); }
		if(piecesVary){
			addMenuItem(`<strong>Pieces:</strong> ${game.pieces}/${game.capstones}`, "rules-rule-menu");
			addMenuItem(`<strong>Capstones:</strong> ${game.capstones}`, "rules-rule-menu");
		}
		if(game.opening && game.opening !== "swap"){ addMenuItem(`<strong>Opening:</strong> ${gameOpeningFull}`, "rules-rule-menu"); }
		// Game type, shown when the Type column is hidden.
		addMenuItem(`<strong>Game Type:</strong> ${gameTypeText}`);
		// create  dropdown div with dropdown class
		const dropdownDiv = document.createElement("div");
		dropdownDiv.className = "dropdown";
		// append the dropdown button and menu to the dropdown div
		dropdownDiv.appendChild(dropdownButton);
		dropdownDiv.appendChild(dropdownMenu);
		// add the dropdown button and menu to the row
		$('<td/>').append(dropdownDiv).css("width", "40px").addClass("right hide-md").attr("data-toggle", "tooltip").attr("data-placement", "left").attr("title", "Game details").appendTo(row);

		// add check of help text settings to rerender tooltip
		if(localStorage.getItem("hovertext") === "true"){
			$('[data-toggle="tooltip"]').tooltip({
				container: 'body',
				trigger: 'hover'
			});
		}
		document.getElementById("gamecount").innerHTML = this.gameslist.length;
	},
	removeGameFromWatchList: function(gameId){
		if(!gameId){return;}
		const gameRow = document.getElementById("game-" + gameId);
		if(gameRow){
			gameRow.remove();
			document.getElementById("gamecount").innerHTML = this.gameslist.length;
		}
	},
	rendeerseekslist: async function(){
		document.getElementById("seeklist").innerHTML = "";
		document.getElementById("seeklistbot").innerHTML = "";
		this.seekslist.sort(function(a,b){return b.player_rating - a.player_rating || ((a.player.toLowerCase()+" "+a.player)>(b.player.toLowerCase()+" "+b.player)?1:-1);});
		let playercount=0;
		let botcount=0;
		let myrating=1000;
		const levelgap=150;
		if(this.myname && this.myRating){
			myrating=this.myRating || 1000;
		}
		// remove private seek badge
		const seekBadge = document.getElementById("seekcount");
		seekBadge.classList.remove("seek-badge");
		for(let a=0;a<this.seekslist.length;a++){
			const seek=this.seekslist[a];
			const mySeek = seek.player.toLowerCase() == this.myname.toLowerCase();
			if(seek.opponent != "0" && seek.opponent != "" && seek.opponent.toLowerCase() != this.myname.toLowerCase() && seek.player.toLowerCase() != this.myname.toLowerCase()){
				continue;
			}
			let colourleft="white";
			let colourright="black";
			let yourColor = 'random';
			if(seek.color=="W"){
				colourright="white";
				yourColor = "black";
				if(mySeek){
					yourColor = colourleft;
				}
			}
			if(seek.color=="B"){
				colourleft="black";
				yourColor = "white";
				if(mySeek){
					yourColor = colourleft;
				}
			}
			// custom player color icon
			const imgstring='<svg class="colourcircle" viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" stroke-width="2" fill="'+colourleft+'"></circle><clipPath id="g-clip"><rect height="16" width="8" x="8" y="0"></rect></clipPath><circle cx="8" cy="8" r="6" stroke-width="2" fill="'+colourright+'" clip-path="url(#g-clip)"></circle></svg>';
			const sizespan = "<span class='badge'>"+seek.size+"</span>";
			const row = $('<tr/>')
				.addClass('seek'+seek.id);
			if(seek.opponent != "" && seek.opponent != "0"){
				row.addClass("privateseek");
				if(!seekBadge.classList.contains("seek-badge")){
					seekBadge.classList.add("seek-badge");
				}
			}
			if(seek.bot === "1"){
				row.appendTo($('#seeklistbot'));
				botcount++;
			}
			else{
				row.appendTo($('#seeklist'));
				playercount++;
			}
			const rating = seek.player_rating;
			let ratingdecoration="";
			let ratingtext="";
			if(rating && seek.player.toLowerCase() != this.myname.toLowerCase() && !this.myname.startsWith("Guest")){
				if(rating>=myrating+levelgap){
					ratingdecoration="<span class='ratingup'>"+("↑".slice(0,Math.min(Math.floor((rating-myrating)/levelgap),3)))+"</span>";
				}
				else if(rating<=myrating-levelgap){
					ratingdecoration="<span class='ratingdown'>"+("↓".slice(0,Math.min(Math.floor((myrating-rating)/levelgap),3)))+"</span>";
				}
				else{
					ratingdecoration="<span class='ratingequal'>≈</span>";
				}

				if(rating>=myrating+levelgap*3){
					ratingtext="This player is much stronger than you";
				}
				else if(rating>=myrating+levelgap*2){
					ratingtext="This player is moderately stronger than you";
				}
				else if(rating>=myrating+levelgap*1){
					ratingtext="This player is a bit stronger than you";
				}
				else if(myrating>=rating+levelgap*3){
					ratingtext="This player is much weaker than you";
				}
				else if(myrating>=rating+levelgap*2){
					ratingtext="This player is moderately weaker than you";
				}
				else if(myrating>=rating+levelgap*1){
					ratingtext="This player is a bit weaker than you";
				}
				else{
					ratingtext="This player is approximately your level";
				}
			}
			let gameType = "";
			let gameTypeText = "";
			if(!seek.unrated && !seek.tournament){
				gameType = "Normal";
				gameTypeText = "Normal game";
			}
			else if(seek.unrated && !seek.tournament){
				gameType = "Unrated";
				gameTypeText = "Unrated game";
			}
			else if(!seek.unrated && seek.tournament){
				gameType = "Tournament";
				gameTypeText = "Tournament game";
			}

			// Opening: full label used in the Rules column and the mobile detail menu.
			const openingFull = seek.opening === "double black stack" ? "Double Black Stack" : "Single Swap";

			const challengePlayerButton = document.createElement("button");
			challengePlayerButton.className = "btn btn-transparent seek-button";
			challengePlayerButton.innerHTML = `<span class='playername'>${seek.player}</span>`;
			const actionButton = document.createElement("button");
			actionButton.className = "btn btn-transparent";
			actionButton.innerHTML = mySeek ? deleteIcon : challengeIcon;
			$('<td/>').append(actionButton).click(seek.id,function(ev){
				if(mySeek){
					return server.removeseek(ev.data);
				}
				return server.acceptseek(ev.data);
			}).attr("data-toggle", "tooltip").attr("title", mySeek ? "Remove seek" : "Challenge " + seek.player).appendTo(row);
			$('<td/>').append(imgstring).attr("data-toggle", "tooltip").attr("title","Your color will be " + yourColor).appendTo(row);
			$('<td/>').addClass("seek-player").append(challengePlayerButton).click(seek.id,function(ev){
				if(mySeek){
					return server.removeseek(ev.data);
				}
				return server.acceptseek(ev.data);
			}).attr("data-toggle", "tooltip").attr("title", mySeek ? "Remove seek" : "Challenge " + seek.player).appendTo(row);
			$('<td/>').append(ratingdecoration + " " + (seek.player_rating || "")).addClass("right").attr("data-toggle", "tooltip").attr("title",ratingtext).appendTo(row);
			// game details
			$('<td/>').append(sizespan).appendTo(row);
			// shared rule values, reused by the Rules cell and the mobile detail menu
			const seekSize = parseInt(seek.size);
			const stdPieces = [0,0,0,10,15,21,30,40,50][seekSize];
			const stdCaps = [0,0,0,0,0,1,1,2,2][seekSize];
			const piecesVary = (seek.pieces !== stdPieces || seek.capstones !== stdCaps);
			const komiText = Math.floor(seek.komi/2) + (seek.komi&1 ? ".5" : "");
			const timeText = formatTimeControl(seek.time, seek.increment, seek.increment_scales);
			const hasExtra = (Number(seek.trigger_move) > 0 && Number(seek.time_amount) > 0);
			const extraText = formatExtraTime(seek.time_amount, seek.trigger_move);
			// Time: base time + increment (playtak-games style); extra time on a 2nd line
			$('<td/>').append(timeText + (hasExtra ? "<br>" + extraText : "")).addClass("time-rule").attr("data-toggle", "tooltip").attr("title", seek.increment_scales ? "Time (minutes) and increment (seconds). n is the current move number" : "Time (minutes) and increment (seconds)").appendTo(row);
			// Rules: consolidated komi / pieces / opening. Only non-default values are
			// shown, each on its own line. The opening name appears without an "Opening:"
			// label (kept compact via a smaller, wrappable font); the per-row tooltip
			// explains only the rules that actually apply to this seek.
			const rulesLines = [];
			const rulesTips = [];
			if(seek.komi > 0){
				rulesLines.push("Komi: " + komiText);
				rulesTips.push("Komi: if the game ends without a road, Black adds this to their flat count.");
			}
			if(piecesVary){
				rulesLines.push("Pieces: " + seek.pieces + "/" + seek.capstones);
				rulesTips.push("Pieces: the number of stones/capstones each player has.");
			}
			if(seek.opening !== "swap"){
				rulesLines.push(openingFull);
				rulesTips.push("Double Black Stack: White opens by placing a stack of two black flats.");
			}
			const rulesCell = $('<td/>').append(rulesLines.join("<br>")).addClass("rules-col rules-rule");
			if(rulesTips.length){
				rulesCell.attr("data-toggle", "tooltip").attr("data-html", "true").attr("title", rulesTips.join("<br>"));
			}
			rulesCell.appendTo(row);
			$('<td/>').append(gameType).addClass("hide-sm").attr("data-toggle", "tooltip").attr("title",gameTypeText).appendTo(row);
			// add the same deetails to a dropdown on mobile
			const dropdownButton = document.createElement("button");
			dropdownButton.className = "btn btn-transparent dropdown-toggle";
			// vertical elipse svg icon
			dropdownButton.innerHTML = ellipsisIcon;
			dropdownButton.setAttribute("data-toggle", "dropdown");
			dropdownButton.setAttribute("aria-haspopup", "true");
			dropdownButton.setAttribute("aria-expanded", "false");
			// set the button id to the seek id
			dropdownButton.id = "seek-" + seek.id;
			const dropdownMenu = document.createElement("div");
			dropdownMenu.className = "dropdown-menu";
			dropdownMenu.id = "seek-" + seek.id + "-menu";
			// aria-label by
			dropdownMenu.setAttribute("aria-labelledby", "seek-" + seek.id);
			// Detail menu items, revealed as their column drops out at narrower widths.
			const addMenuItem = function(html, cls){
				const item = document.createElement("span");
				item.className = "dropdown-item" + (cls ? " " + cls : "");
				if(cls){ item.style.display = "none"; }
				item.innerHTML = html;
				dropdownMenu.appendChild(item);
			};
			// Time control mirrors the Time column; extra time follows it when set.
			addMenuItem(`<strong>Time Control:</strong> ${timeText}`, "time-rule-menu");
			if(hasExtra){ addMenuItem(`<strong>Extra Time:</strong> ${extraText}`, "time-rule-menu"); }
			// Rules detail, shown only when the Rules column is hidden.
			if(seek.komi > 0){ addMenuItem(`<strong>Komi:</strong> ${komiText}`, "rules-rule-menu"); }
			if(piecesVary){
				addMenuItem(`<strong>Pieces:</strong> ${seek.pieces}/${seek.capstones}`, "rules-rule-menu");
				addMenuItem(`<strong>Capstones:</strong> ${seek.capstones}`, "rules-rule-menu");
			}
			if(seek.opening !== "swap"){ addMenuItem(`<strong>Opening:</strong> ${openingFull}`, "rules-rule-menu"); }
			// Game type, shown when the Type column is hidden.
			addMenuItem(`<strong>Game Type:</strong> ${gameTypeText}`);
			// create  dropdown div with dropdown class
			const dropdownDiv = document.createElement("div");
			dropdownDiv.className = "dropdown";
			// append the dropdown button and menu to the dropdown div
			dropdownDiv.appendChild(dropdownButton);
			dropdownDiv.appendChild(dropdownMenu);
			// add the dropdown button and menu to the row
			$('<td/>').append(dropdownDiv).css("width", "40px").addClass("right hide-md").attr("data-toggle", "tooltip").attr("data-placement", "left").attr("title", "Game details").appendTo(row);
		}
		if(!botcount){
			$('<tr/>').append($('<td colspan="9">No Bot Games Currently Available</td>')).appendTo($('#seeklistbot'));
		}
		if(!playercount){
			$('<tr/>').append($('<td colspan="9">No Player Games Currently Available</td>')).appendTo($('#seeklist'));
		}
		document.getElementById("seekcount").innerHTML=playercount;
		document.getElementById("seekcountbot").innerHTML=botcount;
		this.changeseektime=Date.now();
		if(localStorage.getItem("hovertext") === "true"){
			$('[data-toggle="tooltip"]').tooltip({
				container: 'body',
				trigger: 'hover'
			});
		}
	},
	renderOnlinePlayers: function(){
		const onlineTable = document.getElementById("online-list");
		onlineTable.innerHTML = "";
		for(let i = 0; i < this.onlinePlayers.length; i++){
			// if the name is the current loggedin player, skip
			if(this.onlinePlayers[i]=== this.myname){
				continue;
			}
			const player = this.onlinePlayers[i];
			const row = document.createElement("tr");
			// create a player link to the rantings page
			const playerLink = document.createElement("a");
			playerLink.href = "ratings.html#" + player;
			// target="_blank" to open in new tab
			playerLink.target = "_blank";
			playerLink.innerText = player;
			playerLink.setAttribute("data-toggle", "tooltip");
			playerLink.setAttribute("title", "Click to see " + player + "'s rating");
			row.innerHTML += `<td>${playerLink.outerHTML}</td><td>`;
			// createa challenge button
			const challengeButton = document.createElement("button");
			challengeButton.className = "btn btn-transparent";
			challengeButton.setAttribute("data-toggle", "tooltip");
			challengeButton.setAttribute("title", "Challenge " + player);
			challengeButton.innerHTML = challengeIcon;
			challengeButton.setAttribute("onclick", `server.challengePlayer('${player}')`);
			row.innerHTML += `${challengeButton.outerHTML}`;
			// create a message button
			const messageButton = document.createElement("button");
			messageButton.className = "btn btn-transparent";
			messageButton.setAttribute("data-toggle", "tooltip");
			messageButton.setAttribute("title", "Message " + player);
			messageButton.innerHTML = messageIcon;
			messageButton.setAttribute("onclick", `server.messagePlayer('${player}')`);
			row.innerHTML += `${messageButton.outerHTML}`;
			row.innerHTML += `</td>`;
			onlineTable.appendChild(row);
		}
		// add check of help text settings to rerender tooltip
		if(localStorage.getItem("hovertext") === "true"){
			$('[data-toggle="tooltip"]').tooltip({
				container: 'body',
				trigger: 'hover'
			});
		}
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
		chathandler.createRoom(id,"<b>" + player + "</b>");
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
		if(this.connection && this.connection.readyState === 1){
			this.connection.send(e + "\n");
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
		if(!skipDebounce && this.changeseektime+800>Date.now()){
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
		const players=[game.player1,game.player2];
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
			const seekIndex = this.seekslist.findIndex(seek => seek.player.toLowerCase() === game.opponent.toLowerCase() && seek.opponent.toLowerCase() === this.myname.toLowerCase() && seek.size === game.size + "x" + game.size);
			if(seekIndex !== -1){
				this.acceptseek(this.seekslist[seekIndex].id, true);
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
