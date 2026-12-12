// The old classic scripts reach the new modules through these globals: server.js reads and writes the
// server protocol, and the 2D board keeps its game in a TakGame.
import {commands, parse}from '../shared/protocol/protocol.ts';
import {TakGame}from '../features/game/tak-game.ts';
import {connection}from '../shared/connection/connection.ts';
import {boardDefaults, isMobileUserAgent}from '../features/settings/styles.ts';
import {hideDialog, showDialog}from '../shared/ui/dialogs.ts';
import {notify}from '../shared/notify.ts';
import {usePanelsStore}from '../features/layout/panels.ts';
import {playMoveSound}from '../features/settings/page.ts';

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
