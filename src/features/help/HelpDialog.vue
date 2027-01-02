<script setup lang="ts">
import overlayTemplate from './overlay-template.png';
import {ref}from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import Tabs from '../../shared/ui/Tabs.vue';
import {hideDialog, showDialog}from '../../shared/ui/dialogs.ts';

function showPrivacy(){
	hideDialog('help-modal');
	showDialog('privacy-modal');
}
const tab = ref('help-info');
</script>

<template>
	<AppDialog id="help-modal" size="lg">
		<template #title>
			<!-- MIT Icon https://www.svgrepo.com/svg/445803/help-circle -->
			<svg class="size--20" viewBox="0 0 48 48">
				<g>
					<path d="M24,2A22,22,0,1,0,46,24,21.9,21.9,0,0,0,24,2Zm0,40A18,18,0,1,1,42,24,18.1,18.1,0,0,1,24,42Z"/>
					<path d="M24,38h-.4l-.4-.2h-.3l-.3-.3-.3-.3c0-.1-.1-.2-.2-.3s0-.3-.1-.4v-.8c.1-.1.1-.2.1-.4s.2-.2.2-.3l.3-.3a1.9,1.9,0,0,1,1.8-.6h.4l.3.2.3.3.3.3c0,.1.1.2.1.3s.1.3.2.4v.8c-.1.1-.1.2-.2.4s-.1.2-.1.3l-.3.3-.3.3h-.3l-.4.2Z"/>
					<path d="M24.4,30h-.8a2,2,0,0,1-1.1-2.6,7.3,7.3,0,0,1,3.6-3.9A4.9,4.9,0,0,0,25,14.1a5.3,5.3,0,0,0-4.2,1A5.3,5.3,0,0,0,19,18.9a2,2,0,0,1-4,0,8.8,8.8,0,0,1,3.3-6.8,8.8,8.8,0,0,1,7.5-1.9,8.9,8.9,0,0,1,2,16.8,3.7,3.7,0,0,0-1.6,1.7A1.9,1.9,0,0,1,24.4,30Z"/>
				</g>
			</svg>
			Help

		</template>
		<Tabs v-model="tab" :tabs="[{id: 'help-info'}, {id: 'help-rules'}, {id: 'help-controls'}]">
			<template #help-info>
				Info
			</template>
			<template #help-rules>
				Rules
			</template>
			<template #help-controls>
				Controls
			</template>
		</Tabs>
		<!-- content -->
		<div class="tab-content help-dialog__content">
			<!-- 1st card -->
			<div class="tab-pane fade" id="help-info" :class="{'show active': tab === 'help-info'}" aria-labelledby="help-info">
				<div>
					<h4>General information</h4>
					<ul>
						<li>
							Join the Tak communities:
							<ul>
								<li>
									US Tak Association:
									<a
										href="https://ustak.org/"
										target="_blank"
										rel="noopener noreferrer"
										>https://ustak.org/</a
									>
								</li>
								<li>
									<a
										href="https://discord.gg/2xEt42X"
										target="_blank"
										rel="noopener noreferrer"
									>
										Tak Talk Discord
									</a>
									for community discussion, asynchronous games, daily puzzles,
									homemade sets, and more.
								</li>
								<li>
									<a
										href="https://www.reddit.com/r/Tak/"
										target="_blank"
										rel="noopener noreferrer"
									>
										Tak subreddit
									</a>
								</li>
							</ul>
						</li>
						<li>
							Physical commercial sets are currently out of stock (a new edition is in the works) but you can purchase from a licensed craftsmen here:
							<ul>
								<li>
									<a
										href="https://ustak.org/diy-resources/"
										target="_blank"
										rel="noopener noreferrer"
									>
										https://ustak.org/diy-resources/
									</a>
								</li>
							</ul>
						</li>
						<li>
							Rules for Tak were made by
							<a
								href="https://en.wikipedia.org/wiki/James_Ernest"
								target="_blank"
								rel="noopener noreferrer"
								>James Ernest</a
							>
							and
							<a
								href="https://en.wikipedia.org/wiki/Patrick_Rothfuss"
								target="_blank"
								rel="noopener noreferrer"
								>Patrick Rothfuss</a
							>.
						</li>
						<li>
							This is an unofficial implementation by
							<a
								href="https://github.com/chaitu236"
								target="_blank"
								rel="noopener noreferrer"
								>Chaitanya Vadrevu</a
							>
							<br />
							Special thanks to
							<a
								href="https://github.com/nohatCoder"
								target="_blank"
								rel="noopener noreferrer"
								>NohatCoder</a
							>
							for maintenance and updates - including the playtak rating - over several
							years. <br />
							Currently maintained and paid for by the
							<a href="https://ustak.org/" target="_blank" rel="noopener noreferrer"
								>US Tak Association</a
							>.
						</li>
						<li>
							Code can be found here:
							<a
								href="https://github.com/USTakAssociation"
								target="_blank"
								rel="noopener noreferrer"
								>Playtak - Github</a
							>
						</li>
						<li>Ticking sound by FoolBoyMedia.</li>
						<li>
							Icons provided by
							<ul>
								<li> Clock Plus Icon - Dazzle UI | https://www.svgrepo.com/svg/532112/clock-plus </li>
								<li> Message Square Plus Icon - Dazzle UI | https://www.svgrepo.com/svg/533278/message-square-plus </li>
							</ul>
						</li>
						<li>
							<a href="#" @click="showPrivacy"> Privacy Policy</a>
						</li>
					</ul>
				</div>
			</div>
			<!-- 2nd card -->
			<div class="tab-pane fade" id="help-rules" :class="{'show active': tab === 'help-rules'}" aria-labelledby="help-rules">
				<div>
					<h4>Playtak House Rules</h4>
					<ul>
						<li>
							Standard rules for Tak can be found here:
							<ul>
								<li>
									<a
										href="https://ustak.org/play-beautiful-game-tak/"
										target="_blank"
										rel="noopener noreferrer"
									>
										USTA Rules
									</a>
								</li>
								<li>
									<a
										href="https://www.youtube.com/watch?v=M-Fh50QD4qI"
										target="_blank"
										rel="noopener noreferrer"
									>
										Greater Than Games - How to play Tak
									</a>
									[video]
								</li>
							</ul>
						</li>
						<li>
							White always moves first, though they place a Black stone on their first
							move.
						</li>
						<li>
							Games may be played with komi, meaning that if the game ends in a flat
							count, black has a number of virtual flats added to their flat count, so
							that black may win or draw with fewer flats. The size of the komi is
							adjustable.
						</li>
						<li>
							If neither player plays a stone or flattens a standing stone for 25 moves,
							the game is ruled a draw.
						</li>
					</ul>
					<h4>Portable Tak Notation</h4>
					<ul>
						<li>
							PTN or Portable Tak Notation is a method of recording games and describing
							moves using text.
						</li>
						<li>
							You can learn about the game notation here:
							<ul>
								<li>
									<a
										href="https://ustak.org/portable-tak-notation/"
										target="_blank"
										rel="noopener noreferrer"
										>USTA - Portable Tak Notation</a
									>
								</li>
								<li>
									<a
										href="https://www.youtube.com/watch?v=9TIamK9Skhs"
										target="_blank"
										rel="noopener noreferrer"
										>Simmon - Portable Tak Notation</a
									>
									[video]
								</li>
							</ul>
						</li>
					</ul>
				</div>
			</div>
			<!-- 3nd card -->
			<div class="tab-pane fade" id="help-controls" :class="{'show active': tab === 'help-controls'}" aria-labelledby="help-controls">
				<div>
					<h4>Controls</h4>
					<ul>
						<li>
							<h5>Desktop</h5>
							<ul>
								<li>Left-click and drag to rotate the board.</li>
								<li>Scroll wheel to zoom in and out.</li>
								<li>Left-click a piece in your reserves to select it. Left-click on it again (or right-click) to rotate it to make it a wall.</li>
								<li>Left-click a square on the board to place the selected piece or to pick up a piece or stack.</li>
								<li>Right-click and hold on a stack or piece to hide pieces on all other squares, enabling you to see the stack clearly.</li>
							</ul>
						</li>
						<li>
							<h5>Mobile</h5>
							<ul>
								<li>Touch and drag to rotate the board.</li>
								<li>Two-finger pinch to zoom in and out </li>
								<li>Tap a piece from your reserves to select it. Tap it again to rotate it to make it a wall.</li>
								<li>Tap on a square on the board to place the selected piece or to pick up a piece or stack.</li>
							</ul>
						</li>
						<li>
							<h5>General Notes</h5>
							<ul>
								<li>If any of the above controls don't work, it means that the control is invalid for the current move.</li>
								<li>The current player to move is indicated by highlighting their name in the left pane.</li>
								<li>Selecting 'undo move' in the left pane will require your opponent to also click it to approve it.</li>
								<li>Selecting 'offer draw' in the left pane will require your opponent to also click it to accept it.</li>
							</ul>
						</li>
					</ul>
					<h4>Play Locally</h4>
					<ul>
						<li>From the login page, select "Play Scratch."</li>
						<li>Select "New Game" and navigate to the "Play Scratch" tab. From there, select your board size and hit "Play Scratch."</li>
					</ul>
					<h4>Play Online</h4>
					<ul>
						<li>Log in to server by clicking "Log In" button, sign up if necessary, and then log in.</li>
						<li>
							Click on "New Game" in the menu to start a new game or accept another
							player's seek by selecting it in the "Join game" menu.
						</li>
						<li>
							Click on one of the ongoing games from "Watch" menu to watch an ongoing game.
						</li>
					</ul>
					<h4>Board Settings</h4>
					<ul>
						<li>
							Click on the "Settings" icon to change the board style, piece styles, and other options.
						</li>
						<li>You can set a board overlay to customize the look of the board. You can <a :href="overlayTemplate" target="_blank">download the template here</a>.</li>
						<li>You can also change the color and the texture of the border. The border texture can use any image but may need to be adjusted to fit correctly.</li>
					</ul>
				</div>
			</div>
		</div>
	</AppDialog>
</template>

<style scoped>
.help-dialog__content {
	user-select: text;
}
/* a list's headings bold, their items not */
.help-dialog__content ul li ul {
	font-weight: bold;
}
.help-dialog__content ul li ul li {
	font-weight: normal;
}
</style>
