<script setup lang="ts">
// The landing page's upcoming events, filtered by kind. The close button shows once logged in.
import {computed, onMounted, ref}from 'vue';
import Button from '../../shared/ui/Button.vue';
import LoadingIcon from '../../shared/ui/LoadingIcon.vue';
import {useSessionStore}from '../session/store.ts';
import {categoryKey, dates, fetchEvents, links, type Events}from './events.ts';

const session = useSessionStore();
const events = ref<Events>({categories: [], data: []});
const loading = ref(true);
const filter = ref('all');
const shown = computed(() => events.value.data.filter((e) => filter.value === 'all' || categoryKey(e.category) === filter.value));

onMounted(async() => {
	try{
		events.value = await fetchEvents();
	}
	catch(error){
		console.error(error);
	}
	loading.value = false;
});
</script>

<template>
	<section id="events" class="events">
		<div class="events-wrapper">
			<div class="flex flex-space-between">
				<h2>Upcoming <b>Events</b></h2>
				<div v-show="session.status === 'in'" id="close-events">
					<Button :variant="null" pill class="flex flex-center flex-align-center" data-toggle="tooltip" data-placement="auto" title="close" @click="session.landing = false">
										<!-- MLP Icon https://www.svgrepo.com/svg/503004/close -->
										<svg class="svg-accent" viewBox="0 0 24 24" fill="none">
											<path fill-rule="evenodd" clip-rule="evenodd" d="M19.207 6.207a1 1 0 0 0-1.414-1.414L12 10.586 6.207 4.793a1 1 0 0 0-1.414 1.414L10.586 12l-5.793 5.793a1 1 0 1 0 1.414 1.414L12 13.414l5.793 5.793a1 1 0 0 0 1.414-1.414L13.414 12l5.793-5.793z"/>
										</svg>
					</Button>
				</div>
			</div>

			<div id="filter-buttons" :class="{'flex gap--8 flex-wrap': events.categories.length}">
				<Button
					v-for="category in events.categories"
					:id="`filter-${categoryKey(category)}`"
					:key="category"
					pill
					:variant="filter === categoryKey(category) ? 'primary' : null"
					@click="filter = categoryKey(category)"
				>{{ category }}</Button>
			</div>
			<div class="margin-top--16">
				<table>
					<thead>
						<tr>
							<th>Event</th>
							<th>Dates</th>
							<th>Details</th>
						</tr>
					</thead>
					<tbody id="event-data">
						<tr v-for="(e, i) in shown" :key="i">
							<td><b>{{ e.name }}</b></td>
							<td>{{ dates(e) }}</td>
							<td><template v-for="([label, href], j) in links(e)" :key="label">{{ j ? ' | ' : '' }}<a :href target="_blank">{{ label }}</a></template></td>
						</tr>
					</tbody>
				</table>
			</div>
			<LoadingIcon v-show="loading" id="loading-events" />
		</div>
	</section>
</template>
