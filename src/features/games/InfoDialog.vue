<script setup lang="ts">
// About the games history: the database to download instead of scraping, the API, and how the search reads.
import {ref, watch}from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import {openDialogs}from '../../shared/ui/dialogs.ts';
import {dateText}from './format.ts';
import {fetchDatabase}from './api.ts';

const ID = 'games-info';
// the download's size and age, once asked
const database = ref<{size: string; date: string} | null>(null);

// "376 MB": powers of 1000, as a download's size is usually given
function sizeText(bytes: number){
	const units = ['bytes', 'KB', 'MB', 'GB', 'TB'];
	const i = Math.min(units.length - 1, Math.floor(Math.log(Math.max(bytes, 1)) / Math.log(1000)));
	return `${Number((bytes / 1000 ** i).toFixed(i ? 1 : 0))} ${units[i]}`;
}

watch(() => openDialogs.has(ID), async(open) => {
	if(!open || database.value){return;}
	try{
		const db = await fetchDatabase();
		database.value = {size: sizeText(db.size), date: dateText(db.mtimeMs)};
	}
	catch(error){
		// the link works without them
		console.error(error);
	}
});
</script>

<template>
	<AppDialog :id="ID" size="lg">
		<template #title>About the games history</template>
		<div class="games-info">
			<p>Games before 23 April 2016, 5:00 PM UTC are anonymised, and don't show up in a search by player name.</p>
			<h5>Download the games</h5>
			<p>
				Please don't scrape this site: download the whole database instead.<br>
				<a id="games-database-link" href="/games_anon.db.gz">Games database</a>
				<span v-if="database" id="games-database-info"> (about {{ database.size }}, updated {{ database.date }} UTC)</span><br>
				<i>It's updated every day at 5:00 PM UTC. Its moves are in the Play Tak server's notation.</i>
			</p>
			<p>
				The games are in the Play Tak API too; see
				<a href="https://github.com/USTakAssociation/playtak-api" target="_blank" rel="noopener noreferrer">playtak-api on GitHub</a>.
			</p>
			<h5>Searching</h5>
			<ul>
				<li>Game ID: one ID (10), a range (10-100) or a list (10,20,30).</li>
				<li>Players: an exact name, any case. % matches any letters, at the start, the end or both: %ame, nam% or %am%.</li>
				<li>Mirror also matches the players and the result the other way round: White's name as Black, a white win as a black one.</li>
				<li>Dates are days in UTC, both ends included; either end may be left open.</li>
			</ul>
		</div>
	</AppDialog>
</template>

<style scoped>
.games-info {
	color: var(--primary-font-color);
	user-select: text;
}
.games-info h5 {
	margin-top: 16px;
}
</style>
