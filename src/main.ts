import {createApp}from 'vue';
import {createPinia}from 'pinia';
import App from './App.vue';
import {makeRouter}from './router/index.ts';
import {installTooltips}from './shared/ui/tooltips.ts';
import {installPageSettings}from './features/settings/page.ts';
import {installBoards}from './features/board/boards.ts';
import {installServer, server}from './features/game/server.ts';
import {useChatStore}from './features/chat/store.ts';
import {useLobbyStore}from './features/lobby/store.ts';
import {useSessionStore}from './features/session/store.ts';
import {challenge}from './features/create-game/form.ts';
import {connection}from './shared/connection/connection.ts';
import {fetchRating}from './shared/ratings.ts';
import {installStaleBuildReload}from './shared/stale-build.ts';
import {installReview}from './features/game/review.ts';
import {useGameStore}from './features/game/store.ts';

const pinia = createPinia();
const router = makeRouter();
createApp(App).use(pinia).use(router).mount('#app');
installPageSettings(pinia);
installTooltips();
installStaleBuildReload(router, () => {
	// an online game in play, not one watched or a scratch board
	const game = useGameStore(pinia).data;
	return !game.is_scratch && !game.observing && !game.is_game_end;
});
installReview(router);
startGame();

// the connection and the boards, whatever page the app opens on
function startGame(){
	// the stores' links to the server; they listen before the server's own handler, so they hear each line first
	useChatStore(pinia).connect({send: (line) => server.send(line), challenge, myName: () => server.myname ?? ''});
	const session = useSessionStore(pinia);
	const lobby = useLobbyStore(pinia);
	lobby.connect({
		rating: async(player) => {
			const rating = await fetchRating(player);
			// your own, from your seek, shows in the header too
			if(rating && player === session.name){session.rating = rating;}
			return rating;
		},
		acceptSeek: (id) => server.acceptseek(id),
		removeSeek: () => server.removeseek(),
		observe: (game) => server.observegame(game),
		challenge,
		message: (player) => server.messagePlayer(player)
	});
	lobby.listen(connection);
	session.start();

	const startBoards = installBoards();
	// last, so the stores have heard each line from the server first
	installServer();
	// once the app's own start-up has run
	setTimeout(startBoards);
}
