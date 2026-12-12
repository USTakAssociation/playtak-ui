// The old classic scripts reach the new modules through these globals:
// server.js reads and writes the server protocol, board.js keeps its game in a TakGame and draws
// the looks the settings drawer offers.
import {commands, parse}from '../shared/protocol/protocol.ts';
import {IllegalMove, TakGame}from '../features/game/tak-game.ts';
import {connection}from '../shared/connection/connection.ts';
import {boardDefaults, isMobileUserAgent, overlaysMap, piecesMap, squaresMap}from '../features/settings/styles.ts';
import {hideDialog, showDialog}from '../shared/ui/dialogs.ts';
import {notify}from '../shared/notify.ts';
import {closeMenu}from '../features/header/menu.ts';
import {usePanelsStore}from '../features/layout/panels.ts';
import {playMoveSound}from '../features/settings/page.ts';

declare global {
	interface Window {
		TakProtocol: {parse: typeof parse; commands: typeof commands};
		TakGame: typeof TakGame;
		IllegalMove: typeof IllegalMove;
		takConnection: typeof connection;
		boardDefaults: typeof boardDefaults;
		overlaysMap: typeof overlaysMap;
		squaresMap: typeof squaresMap;
		piecesMap: typeof piecesMap;
		isMobileUserAgent: typeof isMobileUserAgent;
		showDialog: typeof showDialog;
		hideDialog: typeof hideDialog;
		closeMobileMenu: () => void;
		toggleSettingsDrawer: () => void;
	}
}

window.TakProtocol = {parse, commands};
window.TakGame = TakGame;
window.IllegalMove = IllegalMove;
window.takConnection = connection;
Object.assign(window, {boardDefaults, overlaysMap, squaresMap, piecesMap, isMobileUserAgent});
// the move sound, through Web Audio (src/features/settings/page.ts)
Object.assign(window, {playMoveSound});
// the dialogs (src/shared/ui/AppDialog.vue)
Object.assign(window, {showDialog, hideDialog});
// the old scripts' alert(type, message) is the alert bar (src/shared/notify.ts)
window.alert = notify as unknown as typeof window.alert;
// board.js closes the header's menu when the window changes size
window.closeMobileMenu = () => void closeMenu();
// the header's settings button, and tests
window.toggleSettingsDrawer = () => {
	const panels = usePanelsStore();
	panels.settingsOpen = !panels.settingsOpen;
};
