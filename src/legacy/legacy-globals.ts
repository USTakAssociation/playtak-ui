// The page's globals, as the old classic scripts made them: the e2e tests (tests/e2e) still drive the page
// through these names, and the bridges in this folder reach each other through some of them.
import {commands, parse}from '../shared/protocol/protocol.ts';
import {TakGame}from '../features/game/tak-game.ts';
import {connection}from '../shared/connection/connection.ts';
import {boardDefaults, isMobileUserAgent}from '../features/settings/styles.ts';
import {hideDialog, showDialog}from '../shared/ui/dialogs.ts';
import {notify}from '../shared/notify.ts';
import {usePanelsStore}from '../features/layout/panels.ts';
import {playMoveSound}from '../features/settings/page.ts';
import * as play from '../features/game/play.ts';
import * as notation from '../features/game/notation.ts';
import {boardMode}from '../features/board/mode.ts';
import {useGameStore}from '../features/game/store.ts';
import {appendPly, goToPly, send2DAction, set2DBoard, set2DBoardPadding, set2DGameTime, set2DGameTimerTurn, set2DPlayer, set2DTimerLive, setDisable2DBoard}from '../features/board/ninja.ts';
import {fromPTN, matchPTNMovement, matchPTNPlacement, parsePTN, parsePTNClock, parseTPS, toPTN}from '../shared/ptn/ptn.ts';

declare global {
	interface Window {
		TakProtocol: {parse: typeof parse; commands: typeof commands};
		TakGame: typeof TakGame;
		takConnection: typeof connection;
		boardDefaults: typeof boardDefaults;
		isMobileUserAgent: typeof isMobileUserAgent;
		showDialog: typeof showDialog;
		hideDialog: typeof hideDialog;
		toggleSettingsDrawer: () => void;
	}
}

window.TakProtocol = {parse, commands};
window.TakGame = TakGame;
window.takConnection = connection;
Object.assign(window, {boardDefaults, isMobileUserAgent});
// the 2D board's messages (src/features/board/ninja.ts)
Object.assign(window, {send2DAction, set2DPlayer, goToPly, set2DBoard, appendPly, setDisable2DBoard, set2DGameTime, set2DGameTimerTurn, set2DTimerLive, set2DBoardPadding});
// the game (src/features/game/play.ts); gameData, isSwitchingBoardMode and pendingServerMoves were
// game-interface.js's top-level lets, which the tests read by name
Object.assign(window, play, notation, {fastrewind: play.firstMove, stepback: play.previousMove, stepforward: play.nextMove, fastforward: play.lastMove});
// the tests take the landing page away with it
Object.assign(window, {hideElement: (id: string) => {document.getElementById(id)!.style.display = 'none';}});
Object.defineProperties(window, {
	is2DBoard: {get: () => boardMode.is2D},
	gameData: {get: () => useGameStore().data},
	isSwitchingBoardMode: {get: () => play.boardSwitch.switching, set: (v: boolean) => {play.boardSwitch.switching = v;}},
	pendingServerMoves: {get: () => play.boardSwitch.pending}
});
// reading and writing notation (src/shared/ptn/ptn.ts)
Object.assign(window, {parsePTN, parsePTNClock, parseTPS, matchPTNPlacement, matchPTNMovement, toPTN, fromPTN});
// the move sound, through Web Audio (src/features/settings/page.ts)
Object.assign(window, {playMoveSound});
// the dialogs (src/shared/ui/AppDialog.vue)
Object.assign(window, {showDialog, hideDialog});
// the old scripts' alert(type, message) is the alert bar (src/shared/notify.ts)
window.alert = notify as unknown as typeof window.alert;
// the header's settings button, and tests
window.toggleSettingsDrawer = () => {
	const panels = usePanelsStore();
	panels.settingsOpen = !panels.settingsOpen;
};
