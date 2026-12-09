// The old classic scripts (server.js) read and write the server protocol through this global.
import {commands, parse}from './protocol/protocol.ts';

declare global {
	interface Window {TakProtocol: {parse: typeof parse; commands: typeof commands}}
}

window.TakProtocol = {parse, commands};
