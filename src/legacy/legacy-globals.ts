// The old classic scripts reach the new modules through these globals:
// server.js reads and writes the server protocol, board.js keeps its game in a TakGame and draws
// the looks the settings drawer offers.
import {commands, parse}from '../shared/protocol/protocol.ts';
import {IllegalMove, TakGame}from '../features/game/tak-game.ts';
import {connection}from '../shared/connection/connection.ts';
import {boardDefaults, isMobileUserAgent, overlaysMap, piecesMap, squaresMap}from '../features/settings/styles.ts';
import {hideDialog, showDialog}from '../shared/ui/dialogs.ts';
import {disposeTooltips, refreshPopovers, refreshTooltips}from '../shared/ui/tooltips.ts';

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
		refreshTooltips: typeof refreshTooltips;
		disposeTooltips: typeof disposeTooltips;
		refreshPopovers: typeof refreshPopovers;
	}
}

window.TakProtocol = {parse, commands};
window.TakGame = TakGame;
window.IllegalMove = IllegalMove;
window.takConnection = connection;
Object.assign(window, {boardDefaults, overlaysMap, squaresMap, piecesMap, isMobileUserAgent});
// the dialogs (src/shared/ui/AppDialog.vue), and Bootstrap's tooltips placed so they show above one
Object.assign(window, {showDialog, hideDialog, refreshTooltips, disposeTooltips, refreshPopovers});
