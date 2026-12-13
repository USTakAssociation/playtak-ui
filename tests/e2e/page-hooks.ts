// The page globals the e2e tests and the fixture recorders drive. Only an e2e build (vite build --mode e2e)
// puts this on the page, ahead of main.ts (vite.config.js); production has none of it. board-3d.ts adds
// boardProbe in the same builds.
import {commands}from '../../src/shared/protocol/protocol.ts';
import {connection}from '../../src/shared/connection/connection.ts';
import {boardDefaults}from '../../src/features/settings/styles.ts';
import {hideDialog, showDialog}from '../../src/shared/ui/dialogs.ts';
import {notify}from '../../src/shared/notify.ts';
import {usePanelsStore}from '../../src/features/layout/panels.ts';
import {playMoveSound}from '../../src/features/settings/page.ts';
import * as play from '../../src/features/game/play.ts';
import * as notation from '../../src/features/game/notation.ts';
import {server}from '../../src/features/game/server.ts';
import {board}from '../../src/features/settings/drawer.ts';
import {boardMode}from '../../src/features/board/mode.ts';
import {useGameStore}from '../../src/features/game/store.ts';
import {useSessionStore}from '../../src/features/session/store.ts';
import {useLobbyStore}from '../../src/features/lobby/store.ts';
import {useChatStore}from '../../src/features/chat/store.ts';
import {useSettingsStore}from '../../src/features/settings/store.ts';
import type {LightName, SettingName, Settings}from '../../src/features/settings/schema.ts';
import type {Color}from '../../src/features/settings/drawer.ts';

Object.assign(window, play, notation, {
	server, notify, playMoveSound, boardDefaults, showDialog, hideDialog,
	TakProtocol: {commands},
	takConnection: connection,
	// the move list's old names
	fastrewind: play.firstMove, stepback: play.previousMove, stepforward: play.nextMove, fastforward: play.lastMove,
	// the drawer's buttons, awaitable
	setBoardMode: (mode: '2d' | '3d') => board.setBoardMode(mode),
	removeCustomPieces: (color: Color) => board.removeCustomPieces(color),
	toggleSettingsDrawer(){
		const panels = usePanelsStore();
		panels.settingsOpen = !panels.settingsOpen;
	},
	playtakSettings: {
		get: <K extends SettingName>(name: K): Settings[K] => useSettingsStore().values[name],
		set<K extends SettingName>(name: K, value: Settings[K]){
			useSettingsStore().values[name] = value;
		},
		setLight(name: LightName, value: number){
			useSettingsStore().values.lighting[name] = value;
		}
	}
});
Object.defineProperties(window, {
	is2DBoard: {get: () => boardMode.is2D},
	gameData: {get: () => useGameStore().data},
	gameStore: {get: () => useGameStore()},
	sessionStore: {get: () => useSessionStore()},
	lobbyStore: {get: () => useLobbyStore()},
	chatStore: {get: () => useChatStore()}
});
