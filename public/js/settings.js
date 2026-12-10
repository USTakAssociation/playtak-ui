const default2DThemes = [
	{ id: "aaron", name: "Aaron"},
	{ id: "aer", name: "Aer"},
	{ id: "aether", name: "Aether"},
	{ id: "aqua", name: "Aqua"},
	{ id: "atlas", name: "Atlas"},
	{ id: "backlit", name: "Backlit"},
	{ id: "bubbletron", name: "BubbleTron"},
	{ id: "classic", name: "Classic"},
	{ id: "discord", name: "Discord"},
	{ id: "essence", name: "Essence"},
	{ id: "fresh", name: "Fresh"},
	{ id: "ignis", name: "Ignis"},
	{ id: "luna", name: "Luna"},
	{ id: "paper", name: "Paper"},
	{ id: "retro", name: "Retro"},
	{ id: "stealth", name: "Stealth"},
	{ id: "terra", name: "Terra"},
	{ id: "zen", name: "Zen"}
];

// Theme the 2D board starts on when the user has never picked one.
const DEFAULT_2D_THEME = "aaron";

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

/*
 * Notify checkbox change for checkbox:
 *	 Disable landing
 */
function disableLanding(){
	playtakSettings.set('hideLanding', !document.getElementById('show-landing').checked);
}

/*
 * Notify checkbox change for checkbox:
 *	 Dark Mode
 */
function checkboxDarkMode(){
	const body = document.body;
	// Handle switching from light to dark
	if(document.getElementById('dark-mode').checked){
		playtakSettings.set('theme', 'dark');
		body.classList.add('dark-theme');
	}
	else{
		playtakSettings.set('theme', 'light');
		body.classList.remove('dark-theme');
		body.classList.add('light-theme');
	}
	// a background never chosen follows the theme
	if(playtakSettings.get('clearColor') === null){
		document.getElementById("clearcolorbox").value = themeBackground();
		applyClearColor();
	}
}

// the board's background in the current theme, when none is chosen
function themeBackground(){
	return document.body.classList.contains('dark-theme') ? boardDefaults.backgroundColor : '#dddddd';
}

/*
 * Notify checkbox change for checkbox:
 *	 Diagonal walls
 */
function checkboxDiagonalWalls(){
	diagonal_walls = document.getElementById('wall-orientation').checked;
	playtakSettings.set('diagonalWalls', diagonal_walls);
	board.updatepieces();
}

/*
 * Notify slider movement:
 *	 Piece size
 */
function sliderPieceSize(newSize){
	if(parseInt(newSize)!=piece_size){
		playtakSettings.set('pieceSize', parseInt(newSize));
		document.getElementById('piece-size-display').innerHTML=newSize;
		piece_size = parseInt(newSize);
		if(fixedcamera || true){
			generateCamera();
		}
		board.updatepieces();
	}
}

/*
 * Notify checkbox change for checkbox:
 *	 Enable or disable animations
 */
function toggleAnimations(event){
	const enabled = event.target.checked;
	playtakSettings.set('animations', enabled);
	animationsEnabled = enabled;
}

/*
 * Update animation speed
 */
function updateAnimationSpeed(value){
	const speed = parseFloat(value);
	animationSpeed = speed;
	playtakSettings.set('animationSpeed', speed);
	document.getElementById('animation-speed-value').textContent = speed.toFixed(1) + 'x';
}

/*
 * Lighting sliders: each has a light-<name>-slider and light-<name>-value in the html and is saved as light_<name>
 */
const lightingSettings = {
	brightness: {unit: '%', set: (v) => {lightBrightness = v / 100;}},
	shadow: {unit: '%', set: (v) => {shadowStrength = v / 100;}},
	angle: {unit: '°', set: (v) => {lightAngle = v;}},
	direction: {unit: '°', set: (v) => {lightDirection = v;}},
	// the point light overhead, as a multiple of its normal strength, and its height above the board
	point: {unit: '×', set: (v) => {
		pointLightStrength = v;
		board.pointLightIntensity = lightIntensity.point * v;
	}},
	height: {unit: '', set: (v) => {
		light_position[1] = v;
		if(board.pointLight){board.pointLight.position.y = v;}
	}},
	fill: {unit: '%', set: (v) => {fillStrength = v / 100;}},
	warmth: {unit: '', set: (v) => {lightWarmth = v / 100;}},
	softness: {unit: '', set: (v) => {shadowSoftness = v;}},
	table: {unit: '%', set: (v) => {tableShade = v / 100;}},
	exposure: {unit: '%', set: (v) => {
		toneExposure = v / 100;
		if(renderer){renderer.toneMappingExposure = toneExposure;}
	}}
};

// Tone mapping squeezes bright areas into range instead of letting them clip to white. value is a THREE tone mapping name.
function setToneMapping(value, save = true){
	toneMapping = value;
	if(save){playtakSettings.set('toneMapping', value);}
	document.getElementById('tone-mapping-select').value = value;
	// three.js only applies exposure inside tone mapping
	document.getElementById('exposure-row').hidden = value === 'NoToneMapping';
	if(renderer){
		renderer.toneMapping = THREE[value];
		// tone mapping is compiled into each material's shader
		scene.traverse((o) => {if(o.material){o.material.needsUpdate = true;}});
	}
	scenehash = NaN;
}

// The shadow map's size in pixels: bigger is sharper and slower
function setShadowQuality(value, save = true){
	shadowMapSize = Number(value);
	if(save){playtakSettings.set('shadowMapSize', Number(value));}
	document.getElementById('shadow-quality-select').value = value;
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
function setLighting(name, value, save = true){
	lightingSettings[name].set(Number(value));
	if(save){playtakSettings.setLight(name, Number(value));}
	document.getElementById(`light-${name}-slider`).value = value;
	document.getElementById(`light-${name}-value`).textContent = `${value}${lightingSettings[name].unit}`;
	updateShadowsVisibility();
	// redraw now, not at the next once-a-second refresh: light changes are not in the scene hash
	scenehash = NaN;
}

// Every setting back to its default and reload. The login, the game in progress and uploads are not settings.
function resetAllSettings(){
	if(!confirm('Put every setting back to its default? Your login, the game in progress and your uploads are kept.')){return;}
	playtakSettings.resetAll();
	location.reload();
}

// Save every setting to a JSON file that can be shared and imported
function exportSettings(){
	const link = document.createElement('a');
	link.href = URL.createObjectURL(new Blob([playtakSettings.exportFile()], {type: 'application/json'}));
	link.download = 'playtak-settings.json';
	link.click();
	URL.revokeObjectURL(link.href);
}

// Replace every setting with the ones in an exported file, from this version or an older one, and reload.
// Only settings are taken from the file: it may come from someone else.
function importSettings(file){
	if(!file){return;}
	file.text().then((text) => {
		if(!playtakSettings.importFile(text)){
			alert('That file is not a settings file exported from Playtak.');
			return;
		}
		location.reload();
	});
}

// Remember which settings groups are open
function settingsGroups(){
	for(const group of document.querySelectorAll('.settings-group')){
		const saved = playtakSettings.get('settingsGroups')[group.dataset.group];
		if(saved !== undefined){group.open = saved;}
		// ontoggle, not addEventListener: this runs again on each switch back to 3D
		group.ontoggle = () => playtakSettings.setGroupOpen(group.dataset.group, group.open);
	}
}

// Every lighting setting back to its default
function resetLighting(){
	playtakSettings.resetLighting();
	for(const name in lightingSettings){setLighting(name, playtakSettings.get('lighting')[name], false);}
	toggleLightFollowsCamera(false);
	setToneMapping('NoToneMapping');
}

/*
 * Notify checkbox change for checkbox:
 *	 Enable or disable shadows
 */
function toggleLightFollowsCamera(follow, save = true){
	lightFollowsCamera = follow;
	if(save){playtakSettings.set('lightFollowsCamera', follow);}
	document.getElementById('light-follows-camera-checkbox').checked = follow;
	updateShadowsVisibility();
	scenehash = NaN;
}

function toggleShadows(event){
	const enabled = event.target.checked;
	playtakSettings.set('shadows', enabled);
	shadowsEnabled = enabled;
	showShadowLightSettings();
	updateShadowsVisibility();
}

// the shadow light's settings do nothing with shadows off
function showShadowLightSettings(){
	document.getElementById('shadow-light-settings').hidden = !shadowsEnabled;
}

/*
 * Notify checkbox change for checkbox:
 *	 Show or hide table
 */
function showTable(event){
	playtakSettings.set('showTable', event.target.checked);
	board.table.visible = event.target.checked;
	if(board.shadowPlane){
		board.shadowPlane.visible = !event.target.checked;
	}
}

/*
 * Notify checkbox change for checkbox:
 *	 Show or hide last move highlighter
 */
function showLastMoveHighlighter(event){
	playtakSettings.set('showLastMove', event.target.checked);
	board.lastMoveHighlighterVisible = event.target.checked;
	if(!event.target.checked){
		board.unHighlightLastMove_sq();
	}
	else{
		// Re-highlight the last moved square when turning on
		if(board.lastMovedSquareList.length > 0){
			const coords = board.lastMovedSquareList.at(-1);
			board.highlightLastMove_sq(board.get_board_obj(coords.file, coords.rank), gameData.move_count - 1);
		}
	}
}

function perspectiveChange(newPerspective){
	if(perspective != +newPerspective){
		playtakSettings.set('perspective', +newPerspective);
		document.getElementById('perspective-display').innerHTML=newPerspective;
		perspective = +newPerspective;
		generateCamera();
	}
}

document.getElementById("piecetexture").onchange=gotnewtexturefile;
function gotnewtexturefile(){
	const reader = new FileReader();
	let fileName;
	if(this.files.length){
		fileName = this.files[0].name;
		const regex = /\s/;
		// ensure the filename has no spaces
		if(regex.test(fileName)){
			alert('danger', 'File name cannot contain spaces, please rename the file and try again');
			return;
		}
		// a file that is not an image never loads as a texture, which stops every piece texture from updating
		if(!this.files[0].type.startsWith('image/')){
			alert('danger', `${fileName} is not an image; 3D models (.glb) go in Custom 3D Pieces`);
			this.value = '';
			return;
		}
		reader.addEventListener("load",fileLoaded,false);
		reader.readAsDataURL(this.files[0]);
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
		appendCustomPieceStyle(name, name, reader.result);
		localStorage.setItem('customPieces', JSON.stringify(uploadPieces));
		localStorage.setItem(name, reader.result);
	}
}

/*
 * Notify radio button check:
 *	 Board style - black
 */
function radioBoardStyleBlack(styleName){
	document.getElementById('board-style-black-' + styleName).checked = true;
	materials.black_sqr_style_name = styleName;
	playtakSettings.set('boardStyleBlack', styleName);
	board.updateboard();
	settingscounter=(settingscounter+1)&15;
}

/*
 * Notify radio button check:
 *	 Board style - white
 */
function radioBoardStyleWhite(styleName){
	document.getElementById('board-style-white-' + styleName).checked = true;
	materials.white_sqr_style_name = styleName;
	playtakSettings.set('boardStyleWhite', styleName);
	board.updateboard();
	settingscounter=(settingscounter+1)&15;
}

/*
 * Notify checkbox change for checkbox:
 *	 Antialiasing
 */
function checkboxAntialiasing(){
	playtakSettings.set('antialiasing', document.getElementById('antialiasing-checkbox').checked);
}

/*
*
*/
function notifyBorderColorChange(){
	const val = document.getElementById("borderColor").value;
	if(val && val.length < 7){return;}
	playtakSettings.set('borderColor', val);
	board.updateBorderColor(val);
}

// Border texture change
/* document.getElementById("border-texture").onchange = setBorderTexture;
function setBorderTexture(){
	if(this.files[0].size > 2097152){
		alert("danger", "File is too big! must be less than 2MB");
		this.value = "";
		return;
	}
	var reader = new FileReader();
	if(this.files.length){
		reader.addEventListener("load",fileLoaded,false);
		reader.readAsDataURL(this.files[0]);
	}
	function fileLoaded(){
		localStorage.borderTexture=reader.result||0;
		board.updateBorderTexture(localStorage.borderTexture);
	}
	// update the state to hide the upload and show the button
	document.getElementById('border-texture-form').style.display = "none";
	document.getElementById('remove-border-texture').style.display = "inline-block";
}

function removeBorderTexture(){
	if(!localStorage.getItem('borderTexture')){
		return;
	}
	document.getElementById("border-texture").value = '';
	// update the settings state to hide the button and show the upload
	localStorage.removeItem('borderTexture');
	board.removeBorderTexture();
	document.getElementById('border-texture-form').style.display = "block";
	document.getElementById('remove-border-texture').style.display = "none";
} */

/*
 * Notify checkbox change for checkbox:
 *	 Show or hide border text
 */
function hideBorderText(event){
	playtakSettings.set('hideBorderText', event.target.checked);
	board.updateLetterVisibility(!event.target.checked);
}

function notifyLetterColorChange(){
	const val = document.getElementById("letterColor").value;
	playtakSettings.set('letterColor', val);
	board.updateLetterColor(val);
}

document.getElementById("board-overlay").onchange = setNewOverlay;
function setNewOverlay(){
	if(this.files[0].size > 2097152){
		console.warn('overlay too big');
		alert('danger', "File is too big! Must be less than 2MB");
		this.value = "";
		return;
	}
	const reader = new FileReader();
	if(this.files.length){
		reader.addEventListener("load",fileLoaded,false);
		reader.readAsDataURL(this.files[0]);
	}
	function fileLoaded(){
		localStorage.boardOverlay=reader.result||0;
		board.addOverlay(localStorage.boardOverlay);
	}
	// update the state to hide the upload and show the button
	document.getElementById('board-overlay-form').style.display = "none";
	document.getElementById('remove-overlay').style.display = "inline-block";
}

function removeOverlay(){
	// update the settings state to hide the button and show the upload
	document.getElementById("board-overlay").value = '';
	localStorage.removeItem('boardOverlay');
	playtakSettings.set('overlay', 'none');
	board.removeOverlay();
	document.getElementById('board-overlay-form').style.display = "block";
	document.getElementById('remove-overlay').style.display = "none";
	// Reset overlay selector UI to None
	const overlaySelect = document.getElementById('overlay_select');
	if(overlaySelect){overlaySelect.innerText = 'None';}
	const options = document.getElementById("overlay_options");
	if(options){
		for(let i = 0; i < options.children.length; i++){
			const element = options.children[i].querySelector("button");
			if(element){element.classList.remove("active");}
		}
	}
	const noneOverlay = document.getElementById('none_overlay');
	if(noneOverlay){noneOverlay.classList.add('active');}
}

/*
 * Notify checkbox change for checkbox:
*/
function addBoardOverlay(event){
	board.addOverlay();
}

function checkboxFixCamera(){
	fixedcamera = document.getElementById('fix-camera-checkbox').checked;
	playtakSettings.set('fixedCamera', fixedcamera);
	generateCamera();
}

function checkboxClick(){
	clickthrough = document.getElementById('click-checkbox').checked;
	playtakSettings.set('clickThrough', clickthrough);
}

function checkboxHover(){
	hovertext = document.getElementById('hover-checkbox').checked;
	playtakSettings.set('hoverText', hovertext);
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

// the background colour chosen in the colour box
function clearcolorchange(value){
	if(value && value.length < 7){return;}
	playtakSettings.set('clearColor', document.getElementById("clearcolorbox").value);
	applyClearColor();
}

// draw the board's background in the colour box's colour
function applyClearColor(){
	clearcolor = parseInt(document.getElementById("clearcolorbox").value.replace('#', '0x'));
	if(renderer){
		renderer.setClearColor(clearcolor,1);
		settingscounter=(settingscounter+1)&15;
	}
}

/*
 * Notify checkbox change for checkbox:
 *	 Hide 'Send' button
 */
function checkboxHideSend(){
	const hide = document.getElementById('hide-send-checkbox').checked;
	playtakSettings.set('hideSendButton', hide);
	document.getElementById('send-button').style.display = hide ? "none" : "initial";
}

/*
 * Notify checkbox change for checkbox:
 *	 Rotate board when player 2
 */
function checkboxAutoRotate(){
	const wasEnabled = playtakSettings.get('autoRotate');
	const isEnabled = document.getElementById('auto-rotate-checkbox').checked;
	playtakSettings.set('autoRotate', isEnabled);
	// Rotate board and reposition pieces when setting is toggled mid-game
	if(wasEnabled !== isEnabled && typeof board !== 'undefined' && board.piece_objects && board.piece_objects.length > 0){
		// Determine if board should be rotated based on player color
		const shouldBeRotated = !gameData.is_scratch && gameData.my_color === 'black';
		const isRotated = board.boardside === 'black';
		// When enabling auto-rotate: rotate if player is black and board isn't rotated
		// When disabling auto-rotate: unrotate if board is currently rotated
		if(isEnabled && shouldBeRotated && !isRotated){
			board.boardside = 'black';
			camera.position.z = -camera.position.z;
			camera.position.x = -camera.position.x;
			controls.target.z = -controls.target.z;
			controls.target.x = -controls.target.x;
		}
		else if(!isEnabled && isRotated){
			board.boardside = 'white';
			camera.position.z = -camera.position.z;
			camera.position.x = -camera.position.x;
			controls.target.z = -controls.target.z;
			controls.target.x = -controls.target.x;
		}
		// Reposition unplayed pieces to reflect new layout
		board.updatepieces();
	}
}

function sliderChatSize(newSize){
	if(+newSize !== playtakSettings.get('chatWidth')){
		chathandler.adjustChatWidth(+newSize);
		playtakSettings.set('chatWidth', +newSize);
		adjustBoardWidth();
	}
}

function sliderAniso(anisoin,lazy){
	if(!lazy || playtakSettings.get('aniso') !== +anisoin){
		anisolevel=[1,4,8,16][anisoin];
		playtakSettings.set('aniso', +anisoin);
		$('#aniso-display').html(["Off","4x","8x","16x"][anisoin]);
		$('#aniso-slider').val(anisoin);
		materials.updateBoardMaterials();
		materials.updatePieceMaterials();
	}
}

function sliderScale(scaleIn,lazy){
	if(!lazy || playtakSettings.get('renderScale') !== +scaleIn){
		scalelevel = [0.5,Math.SQRT1_2,1,Math.SQRT2,2][scaleIn];
		playtakSettings.set('renderScale', +scaleIn);
		$('#scale-display').html(["0.5","0.7","1.0","1.4","2.0"][scaleIn]);
		$('#scale-slider').val(scaleIn);
		onWindowResize();
	}
}

// Reflect the current board mode on the 2D/3D segmented switch.
function updateBoardModeButtons(){
	const buttons = {
		'2d': document.getElementById('board-mode-2d'),
		'3d': document.getElementById('board-mode-3d')
	};
	const active = is2DBoard ? '2d' : '3d';
	for(const mode in buttons){
		const button = buttons[mode];
		if(!button){
			continue;
		}
		button.classList.toggle('active', mode === active);
		button.setAttribute('aria-pressed', mode === active ? 'true' : 'false');
	}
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
		document.getElementById("3d-settings").style.display = "none";
		document.getElementById('2d-settings').style.display = "block";
		load2DSettings();
		init2DBoard();
		set2DBoard(`[Size "${gameData.size}"][Komi "${gameData.komi}"][Flats "${gameData.pieces}"][Caps "${gameData.capstones}"]`);
	}
	else{
		document.getElementById('2d-settings').style.display = "none";
		document.getElementById("3d-settings").style.display = "flex";
		playtakSettings.set('board2D', false);
		is2DBoard = false;
		updateBoardModeButtons();
		document.getElementById("ninja-wrapper").style.display = "none";
		document.getElementById("gamecanvas").style.display = "block";
		makeStyleSelector();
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

function set2DTheme(theme){
	set2DUI({theme});
	const options = document.getElementById("2d-theme-options");
	for(let i = 0; i < options.children.length; i++){
		const element = options.children[i].querySelector("button");
		if(element){
			element.classList.remove("active");
		}
	}
	const themeObject = default2DThemes.find(t => t.id === theme);
	if(!themeObject){
		alert('danger', 'Theme not found: ' + theme);
		return;
	}
	document.getElementById('set-2d-theme').innerText = themeObject.name;
	document.getElementById(theme).classList.add('active');
	playtakSettings.set('ninjaTheme', theme);
	playtakSettings.set('ninjaCustomTheme', null);
}

function set2DCustomTheme(){
	const customTheme = document.getElementById('2d-custom-theme').value;
	if(!customTheme || customTheme.length < 10){
		alert('danger', 'Custom theme must be a valid JSON object with at least 10 characters');
		return;
	}
	const options = document.getElementById("2d-theme-options");
	for(let i = 0; i < options.children.length; i++){
		const element = options.children[i].querySelector("button");
		if(element){
			element.classList.remove("active");
		}
	}
	// clear the active on the default themes
	document.getElementById('set-2d-theme').innerText = 'Custom Theme Set';
	playtakSettings.set('ninjaCustomTheme', customTheme);
	set2DUI({theme: JSON.parse(customTheme)});
}

// PTN Ninja's "2.5D" board: the flat board drawn with perspective. Named to
// keep it distinct from the fully 3D board the 3D mode renders.
function toggle2DBoard3D(){
	playtakSettings.set('ninjaBoard3D', document.getElementById('2d-3d-toggle').checked);
	set2DUI({
		board3D: document.getElementById('2d-3d-toggle').checked
	});
	const options = document.getElementById('2d-board-3d-options');
	if(document.getElementById('2d-3d-toggle').checked){
		options.style.display = 'flex';
	}
	else{
		options.style.display = 'none';
	}
}

function toggle2DOrtho(){
	const value = document.getElementById('2d-ortho').checked;
	playtakSettings.set('ninjaOrthographic', value);
	set2DUI({ orthographic: value});
}

function perspective2DChange(value){
	document.getElementById('2d-perspective-display').innerText = value;
	playtakSettings.set('ninjaPerspective', Number(value));
	set2DUI({ perspective: value });
}

function toggle2DAnimations(){
	const checked = document.getElementById('2d-animations-toggle').checked;
	playtakSettings.set('ninjaAnimations', checked);
	set2DUI({
		animateBoard: checked
	});
}

function toggle2DAxis(){
	const checked = document.getElementById('2d-axis-toggle').checked;
	playtakSettings.set('ninjaAxisLabels', checked);
	set2DUI({
		axisLabels: checked
	});
}

function toggle2DAxisSmall(){
	const checked = document.getElementById('2d-axis-small-toggle').checked;
	playtakSettings.set('ninjaAxisLabelsSmall', checked);
	set2DUI({
		axisLabelsSmall: checked
	});
}

function toggle2DHighlightSquare(){
	const checked = document.getElementById('2d-highlight-toggle').checked;
	playtakSettings.set('ninjaHighlightSquares', checked);
	set2DUI({
		highlightSquares: checked
	});
}

function toggle2DHeader(){
	const checked = document.getElementById('2d-header-toggle').checked;
	playtakSettings.set('ninjaHeader', checked);
	// Tied together: the "game header" covers both the turn indicator strip
	// and the player clocks that live inside it (or above the board).
	set2DUI({
		turnIndicator: checked,
		gameTimer: checked
	});
}

function show2DHeaderEnabled(){
	return playtakSettings.get('ninjaHeader');
}

function generate2DThemes(themes){
	const optionsElement = document.getElementById("2d-theme-options");
	optionsElement.innerHTML = '';
	for(let i = 0; i < themes.length; i++){
		const li = document.createElement("li");
		const button = document.createElement("button");
		button.classList.add("btn", "btn-transparent", "dropdown-item");
		button.id = themes[i].id;
		button.innerText = themes[i].name;
		button.setAttribute("onclick", `set2DTheme('${themes[i].id}'); event.preventDefault();`);
		li.appendChild(button);
		optionsElement.appendChild(li);
	}
}

function load2DSettings(){
	// get available themes
	generate2DThemes(default2DThemes);
	const customTheme = playtakSettings.get('ninjaCustomTheme');
	if(customTheme){
		document.getElementById('set-2d-theme').innerText = 'Custom Theme Set';
		document.getElementById('2d-custom-theme').value = customTheme;
		set2DUI({theme: JSON.parse(customTheme)});
	}
	else{
		// Fall back to the default theme when the saved id is no longer one we offer
		const saved = playtakSettings.get('ninjaTheme');
		set2DTheme(default2DThemes.some(t => t.id === saved) ? saved : DEFAULT_2D_THEME);
	}

	// null: not chosen, PTN Ninja's own default stays
	const board3D = playtakSettings.get('ninjaBoard3D');
	if(board3D !== null){
		document.getElementById('2d-3d-toggle').checked = board3D;
		set2DUI({board3D});
		document.getElementById('2d-board-3d-options').style.display = board3D ? 'flex' : 'none';
	}
	const orthographic = playtakSettings.get('ninjaOrthographic');
	if(orthographic !== null){
		document.getElementById('2d-ortho').checked = orthographic;
		set2DUI({orthographic});
	}
	const perspective = playtakSettings.get('ninjaPerspective');
	if(perspective !== null){
		document.getElementById("2d-perspective-slider").value = perspective;
		document.getElementById('2d-perspective-display').innerText = perspective;
		set2DUI({perspective});
	}
	for(const [name, toggle, option] of [
		['ninjaAnimations', '2d-animations-toggle', 'animateBoard'],
		['ninjaAxisLabels', '2d-axis-toggle', 'axisLabels'],
		['ninjaAxisLabelsSmall', '2d-axis-small-toggle', 'axisLabelsSmall'],
		['ninjaHighlightSquares', '2d-highlight-toggle', 'highlightSquares']
	]){
		const value = playtakSettings.get(name);
		if(value === null){continue;}
		document.getElementById(toggle).checked = value;
		set2DUI({[option]: value});
	}

	const showHeader = show2DHeaderEnabled();
	document.getElementById('2d-header-toggle').checked = showHeader;
	set2DUI({
		turnIndicator: showHeader,
		gameTimer: showHeader
	});
}

/*
 * Settings loaded on initialization. Try to keep them in the order of the window.
 * First the left-hand div, then the right-hand div.
 */
function load3DSettings(){
	settingsGroups();
	if(!is2DBoard){
		animationsEnabled = playtakSettings.get('animations');
		document.getElementById("animations-checkbox").checked = animationsEnabled;
		animationSpeed = playtakSettings.get('animationSpeed');
		document.getElementById("animation-speed-slider").value = animationSpeed;
		document.getElementById("animation-speed-value").textContent = animationSpeed.toFixed(1) + 'x';
		shadowsEnabled = playtakSettings.get('shadows');
		document.getElementById("shadows-checkbox").checked = shadowsEnabled;
		showShadowLightSettings();
		if(playtakSettings.get('lightFollowsCamera')){toggleLightFollowsCamera(true, false);}
		const lighting = playtakSettings.get('lighting');
		for(const name in lightingSettings){setLighting(name, lighting[name], false);}
		setToneMapping(playtakSettings.get('toneMapping'), false);
		setShadowQuality(playtakSettings.get('shadowMapSize'), false);
		document.getElementById("clearcolorbox").value = playtakSettings.get('clearColor') ?? themeBackground();
		applyClearColor();
		diagonal_walls = playtakSettings.get('diagonalWalls');
		document.getElementById("wall-orientation").checked = diagonal_walls;
		piece_size = playtakSettings.get('pieceSize');
		document.getElementById("piece-size-display").innerHTML = piece_size;
		document.getElementById("piece-size-slider").value = piece_size;
		// not chosen: shown on a phone in the dark theme, hidden otherwise
		show_table = playtakSettings.get('showTable') ?? (ismobile && document.body.classList.contains('dark-theme'));
		document.getElementById("show-table").checked = show_table;
		// Apply table visibility setting
		if(board && board.table){
			board.table.visible = show_table;
			if(board.shadowPlane){
				board.shadowPlane.visible = !show_table;
			}
		}
		showLastMove = playtakSettings.get('showLastMove');
		document.getElementById("show-last-move").checked = showLastMove;
		board.lastMoveHighlighterVisible = showLastMove;
		// load white piece style setting
		if(playtakSettings.get('pieceStyleWhite') !== null){
			const styleName = playtakSettings.get('pieceStyleWhite');
			// not default white coral
			if(styleName !== materials.white_piece_style_name && piecesMap[styleName]){
				materials.white_piece_style_name = styleName;
				materials.white_cap_style_name = styleName;
				document.getElementById(`white_${piecesMap[styleName].id}_piece`).classList.add('active');
				document.getElementById(`white_piece_select`).innerText = piecesMap[styleName].name;
			}
			else{
				document.getElementById(`white_${materials.white_piece_style_name}_piece`).classList.add('active');
				document.getElementById(`white_piece_select`).innerText = piecesMap[materials.white_piece_style_name].name;
			}
		}
		else{
			// Set default from boardDefaults
			document.getElementById(`white_${materials.white_piece_style_name}_piece`)?.classList.add('active');
			document.getElementById(`white_piece_select`).innerText = piecesMap[materials.white_piece_style_name]?.name || 'White by Archvenison';
		}
		// load black piece style setting
		if(playtakSettings.get('pieceStyleBlack') !== null){
			const styleName = playtakSettings.get('pieceStyleBlack');
			if(styleName !== materials.white_piece_style_name && piecesMap[styleName]){
				materials.black_piece_style_name = styleName;
				materials.black_cap_style_name = styleName;
				document.getElementById(`black_${piecesMap[styleName].id}_piece`).classList.add('active');
				document.getElementById(`black_piece_select`).innerText = piecesMap[styleName].name;
			}
			else{
				document.getElementById(`black_${materials.black_piece_style_name}_piece`).classList.add('active');
				document.getElementById(`black_piece_select`).innerText = piecesMap[materials.black_piece_style_name].name;
			}
		}
		else{
			// Set default from boardDefaults
			document.getElementById(`black_${materials.black_piece_style_name}_piece`)?.classList.add('active');
			document.getElementById(`black_piece_select`).innerText = piecesMap[materials.black_piece_style_name]?.name || 'Black by Archvenison';
		}

		// load white board style setting
		if(playtakSettings.get('boardStyleWhite') !== null){
			const styleName = playtakSettings.get('boardStyleWhite');
			if(styleName !== materials.white_sqr_style_name && squaresMap[styleName]){
				materials.white_sqr_style_name = styleName;
				document.getElementById(`white_${styleName}_square`).classList.add('active');
				document.getElementById(`white_square_select`).innerText = squaresMap[styleName].name;
			}
			else{
				document.getElementById(`white_${materials.white_sqr_style_name}_square`).classList.add('active');
				document.getElementById(`white_square_select`).innerText = squaresMap[materials.white_sqr_style_name].name;
			}
		}
		else{
			// Set default from boardDefaults
			document.getElementById(`white_${materials.white_sqr_style_name}_square`)?.classList.add('active');
			document.getElementById(`white_square_select`).innerText = squaresMap[materials.white_sqr_style_name]?.name || 'Velvet Sand Diamonds';
		}
		// load black board style setting
		if(playtakSettings.get('boardStyleBlack') !== null){
			const styleName = playtakSettings.get('boardStyleBlack');
			if(styleName !== materials.black_sqr_style_name && squaresMap[styleName]){
				materials.black_sqr_style_name = styleName;
				document.getElementById(`black_${styleName}_square`).classList.add('active');
				document.getElementById(`black_square_select`).innerText = squaresMap[styleName].name;
			}
			else{
				document.getElementById(`black_${materials.black_sqr_style_name}_square`).classList.add('active');
				document.getElementById(`black_square_select`).innerText = squaresMap[materials.black_sqr_style_name].name;
			}
		}
		else{
			// Set default from boardDefaults
			document.getElementById(`black_${materials.black_sqr_style_name}_square`)?.classList.add('active');
			document.getElementById(`black_square_select`).innerText = squaresMap[materials.black_sqr_style_name]?.name || 'Velvet Sand Diamonds';
		}
		// border color setting
		if(playtakSettings.get('borderColor')){
			document.getElementById("borderColor").value = playtakSettings.get('borderColor');
		}
		// load border texture setting
		if(localStorage.getItem("borderTexture")){
			document.getElementById("remove-border-texture").style.display = "inline-block";
			document.getElementById('border-texture-form').style.display = "none";
		}
		//  load border text setting
		if(playtakSettings.get('hideBorderText')){
			board.updateLetterVisibility(false);
			document.getElementById('hide-border-text').checked = true;
		}
		// load letter color setting
		const letterColor = playtakSettings.get('letterColor') || boardDefaults.letterColor;
		document.getElementById("letterColor").value = letterColor;
		board.updateLetterColor(letterColor);
		// board overlay setting
		initOverlaySelector();
		// Only show custom overlay remove button if there's a custom overlay (not a preset)
		if(localStorage.getItem("boardOverlay") && !playtakSettings.get('overlay')){
			document.getElementById("remove-overlay").style.display = "inline-block";
			document.getElementById('board-overlay-form').style.display = "none";
		}
		// auto rotate board when player 2 setting
		document.getElementById("auto-rotate-checkbox").checked = playtakSettings.get('autoRotate');
		// load antialiasing setting
		if(!playtakSettings.get('antialiasing')){
			document.getElementById("antialiasing-checkbox").checked = false;
			antialiasing_mode = false;
		}
		// anisotropic filtering
		sliderAniso(playtakSettings.get('aniso'));
		// rendering scale
		sliderScale(playtakSettings.get('renderScale'));

		perspective = playtakSettings.get('perspective');
		document.getElementById("perspective-display").innerHTML = +perspective;
		document.getElementById("perspective-slider").value = perspective;
		// fixed camera
		fixedcamera = playtakSettings.get('fixedCamera');
		document.getElementById("fix-camera-checkbox").checked = fixedcamera;
		// click through
		clickthrough = playtakSettings.get('clickThrough');
		document.getElementById("click-checkbox").checked = clickthrough;
	}
}

function loadInterfaceSettings(){
	if(playtakSettings.get('hideLanding')){
		document.getElementById("show-landing").checked = false;
	}
	// not chosen: the browser's preference
	const theme = playtakSettings.get('theme') ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? 'dark' : null);
	if(theme === 'dark'){
		document.body.classList.add('dark-theme');
		document.getElementById("dark-mode").checked = true;
		if(playtakSettings.get('clearColor') === null){
			document.getElementById("clearcolorbox").value = themeBackground();
			applyClearColor();
		}
	}
	// chat hides its own times
	document.getElementById("hide-chat-time").checked = playtakSettings.get('hideChatTimes');
	if(playtakSettings.get('hideSendButton')){
		document.getElementById("hide-send-checkbox").checked = true;
		document.getElementById("send-button").style.display = "none";
	}
	chathandler.adjustChatWidth(playtakSettings.get('chatWidth'));
	adjustsidemenu();
	// not chosen: on unless on a phone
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
	document.getElementById("hover-checkbox").checked = hovertext;
}
