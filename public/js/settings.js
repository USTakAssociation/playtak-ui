// What the settings do to the page and the boards. The settings drawer (src/features/settings) changes
// them; here each change reaches the board in use, and each board takes every setting when it starts.

// sound controls
function turnsoundon(){
	const movesound = document.getElementById("move-sound");
	const chimesound = document.getElementById("chime-sound");
	const hurrysound = document.getElementById("hurry-sound");
	movesound.muted = false;
	chimesound.muted = false;
	hurrysound.muted = false;
	movesound.currentTime=0;
	movesound.play();
	playtakSettings.set('sound', true);
	document.getElementById("soundoff").style.display="none";
	document.getElementById("soundon").style.display="inline-block";
}

function turnsoundoff(){
	const movesound = document.getElementById("move-sound");
	const chimesound = document.getElementById("chime-sound");
	const hurrysound = document.getElementById("hurry-sound");
	movesound.muted = true;
	chimesound.muted = true;
	hurrysound.muted = true;
	playtakSettings.set('sound', false);
	document.getElementById("soundoff").style.display="inline-block";
	document.getElementById("soundon").style.display="none";
}

// Each lighting slider's effect, by its name in the lighting setting
const lightingSettings = {
	brightness: (v) => {lightBrightness = v / 100;},
	shadow: (v) => {shadowStrength = v / 100;},
	angle: (v) => {lightAngle = v;},
	direction: (v) => {lightDirection = v;},
	// the point light overhead, as a multiple of its normal strength, and its height above the board
	point: (v) => {
		pointLightStrength = v;
		board.pointLightIntensity = lightIntensity.point * v;
	},
	height: (v) => {
		light_position[1] = v;
		if(board.pointLight){board.pointLight.position.y = v;}
	},
	fill: (v) => {fillStrength = v / 100;},
	warmth: (v) => {lightWarmth = v / 100;},
	softness: (v) => {shadowSoftness = v;},
	table: (v) => {tableShade = v / 100;},
	exposure: (v) => {
		toneExposure = v / 100;
		if(renderer){renderer.toneMappingExposure = toneExposure;}
	}
};

function applyLighting(){
	const lighting = playtakSettings.get('lighting');
	for(const name in lightingSettings){lightingSettings[name](lighting[name]);}
	updateShadowsVisibility();
	// redraw now, not at the next once-a-second refresh: light changes are not in the scene hash
	scenehash = NaN;
}

// Tone mapping squeezes bright areas into range instead of letting them clip to white. value is a THREE tone mapping name.
function applyToneMapping(value){
	toneMapping = value;
	if(renderer){
		renderer.toneMapping = THREE[value];
		// tone mapping is compiled into each material's shader
		scene.traverse((o) => {if(o.material){o.material.needsUpdate = true;}});
	}
	scenehash = NaN;
}

// The shadow map's size in pixels: bigger is sharper and slower
function applyShadowQuality(value){
	shadowMapSize = value;
	if(shadowLight){
		shadowLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
		// three.js makes a new map at the new size when the old one is gone
		if(shadowLight.shadow.map){
			shadowLight.shadow.map.dispose();
			shadowLight.shadow.map = null;
		}
	}
	scenehash = NaN;
}

function isDarkTheme(){
	return (playtakSettings.get('theme') ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? 'dark' : null)) === 'dark';
}

function applyTheme(){
	const dark = isDarkTheme();
	document.body.classList.toggle('dark-theme', dark);
	if(!dark && playtakSettings.get('theme') === 'light'){document.body.classList.add('light-theme');}
	// a background never chosen follows the theme
	applyClearColor();
}

// the board's background in the current theme, when none is chosen
function themeBackground(){
	return document.body.classList.contains('dark-theme') ? boardDefaults.backgroundColor : '#dddddd';
}

function applyClearColor(){
	clearcolor = parseInt((playtakSettings.get('clearColor') ?? themeBackground()).replace('#', '0x'));
	if(renderer){
		renderer.setClearColor(clearcolor,1);
		settingscounter=(settingscounter+1)&15;
	}
}

function applyHoverText(){
	hovertext = playtakSettings.get('hoverText') ?? !ismobile;
	if(hovertext){
		$('[data-toggle="tooltip"]').tooltip({
			container: 'body',
			trigger: 'hover'
		});
	}
	else{
		$('[data-toggle="tooltip"]').tooltip('dispose');
	}
}

// not chosen: shown on a phone in the dark theme, hidden otherwise
function applyShowTable(){
	show_table = playtakSettings.get('showTable') ?? (ismobile && document.body.classList.contains('dark-theme'));
	if(board && board.table){
		board.table.visible = show_table;
		if(board.shadowPlane){
			board.shadowPlane.visible = !show_table;
		}
	}
}

// a colour's pieces: the chosen style while it is still on offer, otherwise the default
function applyPieceStyle(color){
	const id = playtakSettings.get(color === 'white' ? 'pieceStyleWhite' : 'pieceStyleBlack');
	const style = id && piecesMap[id] ? id : boardDefaults[`${color}Pieces`];
	materials[`${color}_piece_style_name`] = style;
	materials[`${color}_cap_style_name`] = id && piecesMap[id] ? id : boardDefaults[`${color}Caps`];
}

function applySquareStyle(color){
	const id = playtakSettings.get(color === 'white' ? 'boardStyleWhite' : 'boardStyleBlack');
	materials[`${color}_sqr_style_name`] = id && squaresMap[id] ? id : boardDefaults[`${color}Squares`];
}

function borderColor(){
	return playtakSettings.get('borderColor') || boardDefaults.borderColor;
}

function letterColor(){
	return playtakSettings.get('letterColor') || boardDefaults.letterColor;
}

// the overlay on the board: an uploaded one first, then the chosen preset
function applyOverlay(){
	board.removeOverlay();
	const id = playtakSettings.get('overlay');
	if(localStorage.getItem('boardOverlay')){
		board.addOverlay(localStorage.getItem('boardOverlay'));
	}
	else if(id !== 'none'){
		board.addOverlay('images/board/overlays/' + overlaysMap[overlaysMap[id] ? id : boardDefaults.overlay].file);
	}
	settingscounter = (settingscounter + 1) & 15;
}

function applyAniso(){
	anisolevel = [1,4,8,16][playtakSettings.get('aniso')];
	materials.updateBoardMaterials();
	materials.updatePieceMaterials();
}

function applyRenderScale(){
	scalelevel = [0.5,Math.SQRT1_2,1,Math.SQRT2,2][playtakSettings.get('renderScale')];
	onWindowResize();
}

// Turn the board to match the rotate setting when it changes mid-game
function rotateForSetting(isEnabled, wasEnabled){
	if(wasEnabled === isEnabled || typeof board === 'undefined' || !board.piece_objects || board.piece_objects.length === 0){return;}
	// Determine if board should be rotated based on player color
	const shouldBeRotated = !gameData.is_scratch && gameData.my_color === 'black';
	const isRotated = board.boardside === 'black';
	// When enabling auto-rotate: rotate if player is black and board isn't rotated
	// When disabling auto-rotate: unrotate if board is currently rotated
	if((isEnabled && shouldBeRotated && !isRotated) || (!isEnabled && isRotated)){
		board.boardside = isRotated ? 'white' : 'black';
		camera.position.z = -camera.position.z;
		camera.position.x = -camera.position.x;
		controls.target.z = -controls.target.z;
		controls.target.x = -controls.target.x;
	}
	// Reposition unplayed pieces to reflect new layout
	board.updatepieces();
}

function apply2DTheme(){
	const custom = playtakSettings.get('ninjaCustomTheme');
	if(custom){
		try{
			set2DUI({theme: JSON.parse(custom)});
			return;
		}
		catch(e){
			// a theme that no longer reads falls back to the chosen one
		}
	}
	const saved = playtakSettings.get('ninjaTheme');
	set2DUI({theme: saved});
}

// Each setting's effect when it changes. The 3D ones change only in 3D, the 2D ones only in 2D:
// the drawer shows the settings of the board in use.
const settingEffects = {
	theme: applyTheme,
	chatWidth(width){
		chathandler.adjustChatWidth(width);
		adjustBoardWidth();
	},
	hoverText: applyHoverText,

	ninjaTheme: apply2DTheme,
	ninjaCustomTheme: apply2DTheme,
	ninjaBoard3D: (v) => set2DUI({board3D: v}),
	ninjaOrthographic: (v) => set2DUI({orthographic: v}),
	ninjaPerspective: (v) => set2DUI({perspective: v}),
	ninjaAnimations: (v) => set2DUI({animateBoard: v}),
	ninjaAxisLabels: (v) => set2DUI({axisLabels: v}),
	ninjaAxisLabelsSmall: (v) => set2DUI({axisLabelsSmall: v}),
	ninjaHighlightSquares: (v) => set2DUI({highlightSquares: v}),
	// the "game header" covers both the turn indicator strip and the player clocks inside it
	ninjaHeader: (v) => set2DUI({turnIndicator: v, gameTimer: v}),

	animations(v){animationsEnabled = v;},
	animationSpeed(v){animationSpeed = v;},
	shadows(v){
		shadowsEnabled = v;
		updateShadowsVisibility();
	},
	lightFollowsCamera(v){
		lightFollowsCamera = v;
		updateShadowsVisibility();
		scenehash = NaN;
	},
	lighting: applyLighting,
	toneMapping: applyToneMapping,
	shadowMapSize: applyShadowQuality,
	clearColor: applyClearColor,
	diagonalWalls(v){
		diagonal_walls = v;
		board.updatepieces();
	},
	pieceSize(v){
		piece_size = v;
		generateCamera();
		board.updatepieces();
	},
	showTable: applyShowTable,
	showLastMove(v){
		showLastMove = v;
		board.lastMoveHighlighterVisible = v;
		if(!v){
			board.unHighlightLastMove_sq();
		}
		else if(board.lastMovedSquareList.length > 0){
			// Re-highlight the last moved square when turning on
			const coords = board.lastMovedSquareList.at(-1);
			board.highlightLastMove_sq(board.get_board_obj(coords.file, coords.rank), gameData.move_count - 1);
		}
	},
	pieceStyleWhite: () => updatePieceStyle('white'),
	pieceStyleBlack: () => updatePieceStyle('black'),
	customPieceWhite: () => updatePieceStyle('white'),
	customPieceBlack: () => updatePieceStyle('black'),
	boardStyleWhite: () => updateSquareStyle('white'),
	boardStyleBlack: () => updateSquareStyle('black'),
	borderColor: () => board.updateBorderColor(borderColor()),
	letterColor: () => board.updateLetterColor(letterColor()),
	hideBorderText: (v) => board.updateLetterVisibility(!v),
	overlay: applyOverlay,
	autoRotate: rotateForSetting,
	aniso: applyAniso,
	renderScale: applyRenderScale,
	perspective(v){
		perspective = v;
		generateCamera();
	},
	fixedCamera(v){
		fixedcamera = v;
		generateCamera();
	},
	clickThrough(v){clickthrough = v;}
};
for(const name in settingEffects){playtakSettings.onChange(name, settingEffects[name]);}

function updatePieceStyle(color){
	applyPieceStyle(color);
	board.updatepieces();
	settingscounter = (settingscounter + 1) & 15;
}

function updateSquareStyle(color){
	applySquareStyle(color);
	board.updateboard();
	settingscounter = (settingscounter + 1) & 15;
}

// ---- Uploads: not settings, saved as they are under their own keys ----

// A piece texture, offered in both colours' piece menus under its file name
function uploadPieceTexture(input){
	const reader = new FileReader();
	let fileName;
	if(input.files.length){
		fileName = input.files[0].name;
		// ensure the filename has no spaces
		if(/\s/.test(fileName)){
			alert('danger', 'File name cannot contain spaces, please rename the file and try again');
			return;
		}
		// a file that is not an image never loads as a texture, which stops every piece texture from updating
		if(!input.files[0].type.startsWith('image/')){
			alert('danger', `${fileName} is not an image; 3D models (.glb) go in Custom 3D Pieces`);
			input.value = '';
			return;
		}
		reader.addEventListener("load",fileLoaded,false);
		reader.readAsDataURL(input.files[0]);
	}
	function fileLoaded(){
		// split on the last .{ext} to ge the name
		const name = fileName.replace(/\.[^/.]+$/, "");
		const uploadPieces = JSON.parse(localStorage['customPieces'] || '[]');
		if(uploadPieces.includes(name)){
			alert('warning', 'File has already been uploaded, please delete it from the list first');
			return;
		}
		uploadPieces.push(name);
		addCustomPieceStyle(name, reader.result);
		localStorage.setItem('customPieces', JSON.stringify(uploadPieces));
		localStorage.setItem(name, reader.result);
	}
}

function addCustomPieceStyle(id, image){
	piecesMap[id] = {id, name: id, multi_file: false, fix_position: true, custom: true, image};
}

// The uploaded piece textures into the piece menus, as the 3D board starts
function loadCustomPieceStyles(){
	// legacy version
	if(localStorage.piecetexture0){
		addCustomPieceStyle('piecetexture0', localStorage.piecetexture0);
	}
	if(localStorage.piecetexture1){
		addCustomPieceStyle('piecetexture1', localStorage.piecetexture1);
	}
	const uploadPieces = JSON.parse(localStorage['customPieces'] || '[]');
	// some how a piece can be deleted from local storage but not from the list
	const kept = uploadPieces.filter((name) => localStorage[name]);
	for(const name of kept){addCustomPieceStyle(name, localStorage[name]);}
	if(kept.length !== uploadPieces.length){localStorage.setItem('customPieces', JSON.stringify(kept));}
}

function deleteCustomPiece(id){
	localStorage.removeItem(id);
	delete piecesMap[id];
	for(const color of ['White', 'Black']){
		if(playtakSettings.get(`customPiece${color}`) === id){
			playtakSettings.set(`customPiece${color}`, null);
			playtakSettings.set(`pieceStyle${color}`, null);
		}
	}
	const uploadPieces = JSON.parse(localStorage['customPieces'] || '[]');
	localStorage.setItem('customPieces', JSON.stringify(uploadPieces.filter((name) => name !== id)));
}

function uploadOverlay(input){
	if(input.files[0].size > 2097152){
		console.warn('overlay too big');
		alert('danger', "File is too big! Must be less than 2MB");
		input.value = "";
		return;
	}
	const reader = new FileReader();
	reader.addEventListener("load", () => {
		localStorage.boardOverlay = reader.result || 0;
		playtakSettings.showCustomOverlay(true);
		applyOverlay();
	}, false);
	reader.readAsDataURL(input.files[0]);
}

function removeCustomOverlay(){
	localStorage.removeItem('boardOverlay');
	playtakSettings.showCustomOverlay(false);
	applyOverlay();
}

// ---- The boards ----

// Reflect the current board mode on the drawer's 2D/3D switch.
function updateBoardModeButtons(){
	playtakSettings.showBoardMode(is2DBoard ? '2d' : '3d');
}

function setBoardMode(mode){
	const want2D = mode === '2d';
	// Clicking the already-active button must not tear down and rebuild the board.
	if(want2D === is2DBoard){
		return;
	}
	isSwitchingBoardMode = true;
	removeBoardMessageHandler();
	removeEventListeners();
	if(want2D){
		playtakSettings.set('board2D', true);
		is2DBoard = true;
		updateBoardModeButtons();
		// hide the 3d board and show the 2d board
		document.getElementById("gamecanvas").style.display = "none";
		document.getElementById("ninja-wrapper").style.display = "block";
		load2DSettings();
		init2DBoard();
		set2DBoard(`[Size "${gameData.size}"][Komi "${gameData.komi}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]`);
	}
	else{
		playtakSettings.set('board2D', false);
		is2DBoard = false;
		updateBoardModeButtons();
		document.getElementById("ninja-wrapper").style.display = "none";
		document.getElementById("gamecanvas").style.display = "block";
		loadCustomPieceStyles();
		load3DSettings();
		// also starts the render loop
		init3DBoard();
	}
	if(localStorage.getItem("currentGame") && want2D){
		// the PTN Ninja iframe needs a moment to load before it takes the game
		setTimeout(() => {
			loadCurrentGameState();
			processPendingServerMoves();
		}, 400);
	}
	else if(localStorage.getItem("currentGame")){
		// straight away, so the empty board init3DBoard built is replaced before it is ever drawn
		loadCurrentGameState();
		processPendingServerMoves();
	}
	else{
		processPendingServerMoves();
	}
}

function show2DHeaderEnabled(){
	return playtakSettings.get('ninjaHeader');
}

// Every 2D setting to PTN Ninja; one never chosen leaves PTN Ninja's own default
function load2DSettings(){
	apply2DTheme();
	for(const name of ['ninjaBoard3D', 'ninjaOrthographic', 'ninjaPerspective', 'ninjaAnimations', 'ninjaAxisLabels', 'ninjaAxisLabelsSmall', 'ninjaHighlightSquares']){
		const value = playtakSettings.get(name);
		if(value !== null){settingEffects[name](value);}
	}
	settingEffects.ninjaHeader(show2DHeaderEnabled());
}

// Every 3D setting into the 3D board's variables, before it is built
function load3DSettings(){
	if(is2DBoard){return;}
	const get = (name) => playtakSettings.get(name);
	animationsEnabled = get('animations');
	animationSpeed = get('animationSpeed');
	shadowsEnabled = get('shadows');
	lightFollowsCamera = get('lightFollowsCamera');
	applyLighting();
	applyToneMapping(get('toneMapping'));
	applyShadowQuality(get('shadowMapSize'));
	applyClearColor();
	diagonal_walls = get('diagonalWalls');
	piece_size = get('pieceSize');
	applyShowTable();
	showLastMove = get('showLastMove');
	board.lastMoveHighlighterVisible = showLastMove;
	applyPieceStyle('white');
	applyPieceStyle('black');
	applySquareStyle('white');
	applySquareStyle('black');
	if(get('hideBorderText')){board.updateLetterVisibility(false);}
	board.updateLetterColor(letterColor());
	if(!get('overlay')){board.updateBorderColor(borderColor());}
	antialiasing_mode = get('antialiasing');
	applyAniso();
	applyRenderScale();
	perspective = get('perspective');
	fixedcamera = get('fixedCamera');
	clickthrough = get('clickThrough');
}

function loadInterfaceSettings(){
	if(isDarkTheme()){document.body.classList.add('dark-theme');}
	applyClearColor();
	chathandler.adjustChatWidth(playtakSettings.get('chatWidth'));
	adjustsidemenu();
	applyHoverText();
}
