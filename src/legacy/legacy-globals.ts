// Page globals the e2e tests drive, and that the bridges here use to reach each other.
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
import {useSessionStore}from '../features/session/store.ts';
import {useLobbyStore}from '../features/lobby/store.ts';
import {useChatStore}from '../features/chat/store.ts';
import {useSettingsStore}from '../features/settings/store.ts';
import type {LightName, SettingName, Settings}from '../features/settings/schema.ts';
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
		playtakSettings: {
			get<K extends SettingName>(name: K): Settings[K];
			set<K extends SettingName>(name: K, value: Settings[K]): void;
			setLight(name: LightName, value: number): void;
		};
	}
}

window.TakProtocol = {parse, commands};
window.TakGame = TakGame;
window.takConnection = connection;
Object.assign(window, {boardDefaults, isMobileUserAgent});
// the 2D board's messages (src/features/board/ninja.ts)
Object.assign(window, {send2DAction, set2DPlayer, goToPly, set2DBoard, appendPly, setDisable2DBoard, set2DGameTime, set2DGameTimerTurn, set2DTimerLive, set2DBoardPadding});
// gameData, isSwitchingBoardMode and pendingServerMoves were globals the tests read by name
Object.assign(window, play, notation, {fastrewind: play.firstMove, stepback: play.previousMove, stepforward: play.nextMove, fastforward: play.lastMove});
Object.defineProperties(window, {
	is2DBoard: {get: () => boardMode.is2D},
	gameData: {get: () => useGameStore().data},
	gameStore: {get: () => useGameStore()},
	sessionStore: {get: () => useSessionStore()},
	lobbyStore: {get: () => useLobbyStore()},
	chatStore: {get: () => useChatStore()},
	isSwitchingBoardMode: {get: () => play.boardSwitch.switching, set: (v: boolean) => {play.boardSwitch.switching = v;}},
	pendingServerMoves: {get: () => play.boardSwitch.pending}
});
// reading and writing notation (src/shared/ptn/ptn.ts)
Object.assign(window, {parsePTN, parsePTNClock, parseTPS, matchPTNPlacement, matchPTNMovement, toPTN, fromPTN});
// the move sound, through Web Audio (src/features/settings/page.ts)
Object.assign(window, {playMoveSound});
// the dialogs (src/shared/ui/AppDialog.vue)
Object.assign(window, {showDialog, hideDialog});
// alert(type, message) is the alert bar
window.alert = notify as unknown as typeof window.alert;
// the header's settings button, and tests
window.toggleSettingsDrawer = () => {
	const panels = usePanelsStore();
	panels.settingsOpen = !panels.settingsOpen;
};
// the settings, as the tests read and change them
window.playtakSettings = {
	get: (name) => useSettingsStore().values[name],
	set(name, value){
		useSettingsStore().values[name] = value;
	},
	setLight(name, value){
		useSettingsStore().values.lighting[name] = value;
	}
};
