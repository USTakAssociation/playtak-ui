<script setup lang="ts">
// The game panel beside the board: the players, their clocks and the rules, so far. The moves and
// the buttons are still the old page's, in between.
import PlayerBox from './PlayerBox.vue';
import RulesStrip from './RulesStrip.vue';
</script>

<template>
	<Teleport to="#rmenu > .player-box:first-child"><PlayerBox who="opp" /></Teleport>
	<RulesStrip />
	<Teleport to="#rmenu > .player-box:last-child"><PlayerBox who="me" /></Teleport>
</template>
