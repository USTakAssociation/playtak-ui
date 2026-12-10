// The old classic scripts reach the new modules through these globals:
// server.js reads and writes the server protocol, board.js keeps its game in a TakGame and draws
// the looks the settings drawer offers.
import {commands, parse}from '../shared/protocol/protocol.ts';
import {IllegalMove, TakGame}from '../features/game/tak-game.ts';
import {boardDefaults, isMobileUserAgent, overlaysMap, piecesMap, squaresMap}from '../features/settings/styles.ts';

declare global {
	interface Window {
		TakProtocol: {parse: typeof parse; commands: typeof commands};
		TakGame: typeof TakGame;
		IllegalMove: typeof IllegalMove;
		boardDefaults: typeof boardDefaults;
		overlaysMap: typeof overlaysMap;
		squaresMap: typeof squaresMap;
		piecesMap: typeof piecesMap;
		isMobileUserAgent: typeof isMobileUserAgent;
	}
}

window.TakProtocol = {parse, commands};
window.TakGame = TakGame;
window.IllegalMove = IllegalMove;
Object.assign(window, {boardDefaults, overlaysMap, squaresMap, piecesMap, isMobileUserAgent});
