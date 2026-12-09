// The old classic scripts reach the new modules through these globals:
// server.js reads and writes the server protocol, board.js keeps its game in a TakGame.
import {commands, parse}from '../shared/protocol/protocol.ts';
import {IllegalMove, TakGame}from '../features/game/tak-game.ts';

declare global {
	interface Window {
		TakProtocol: {parse: typeof parse; commands: typeof commands};
		TakGame: typeof TakGame;
		IllegalMove: typeof IllegalMove;
	}
}

window.TakProtocol = {parse, commands};
window.TakGame = TakGame;
window.IllegalMove = IllegalMove;
