<script setup lang="ts">
// The landing page's upcoming events, filtered by kind. The close button shows once logged in.
import {computed, onMounted, ref}from 'vue';
import Button from '../../shared/ui/Button.vue';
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
			<div v-show="loading" id="loading-events" class="loading flex flex-column flex-align-center flex-center">
								<!-- Tak loading icon -->
								<svg id="eIZHlkQSopD1" width="100px" viewBox="0 0 322 333" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
									<g id="eIZHlkQSopD21_to" transform="translate(156.137404,-68.747306)">
										<g transform="translate(-328.442978,-343.332138)">
											<path d="M311.446381,301.72814L181.86988,236.01434l2.31386,49.97951l127.26264,68.95321l127.26264-64.32548l1.703388-49.275111-130.605587-61.511321" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.7"/>
											<path d="M311.44638,355.87261l.92555-54.14447l126.33709-60.38167" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.7"/>
											<path d="M304.50478,298.48873l7.86715,3.70219v0" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
											<path d="M179.36093,233.226908l133.011002-53.461463" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="5.9"/>
											<path d="M187.338363,284.20992c-.23051-.0829-2.228383-42.73749-2.008763-42.86345q.0308-.0177,124.02725,62.94902-.936136,44.275504-.965667,45.250045" transform="translate(18.048442 50.165292)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
											<path d="M314.73227,345.9967c.12149-2.12045,0-42.017209,0-42.89424c0-.50088,122.847671-57.824683,122.922361-57.749993.17823.17824-1.960741,43.183303-2.156441,43.339723-.0827.0661-18.84441,9.55605-41.6928,21.08885s-50.03661,25.26675-60.41827,30.51988l-18.87575,9.55113Z" transform="translate(18.07172 50.165292)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
											<path d="M434.68067,364.075751c-.305236-.886472-128.722551-65.00629-127.707259-65.401108.669627-.260399,126.985102-50.461121,127.059792-50.386431.17823.17824,124.803949,58.488857,124.608249,58.645277" transform="translate(-105.162569-15.421729)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										</g>
									</g>
									<g id="eIZHlkQSopD101_to" transform="translate(159.586113,-65.806554)">
										<g transform="translate(-303.926314,-203.923043)">
											<path d="M187.014758,186.782838l-.517148,42.752682l108.109762,71.013532l1.567488-50.188742-108.701804-62.808993" transform="translate(-13.591378-42.513835)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
											<path d="M167.171091,242.703479l128.427556-35.347092" transform="translate(3.765193-95.86076)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
											<path d="M296.63764,250.82309l148.5502-50.905058" transform="translate(-13.740499-42.364714)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.7"/>
											<path d="M296.63764,303.302978l148.5502-53.405438l3.23941-51.36783" transform="translate(-13.740499-42.364714)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
											<path d="M311.115184,153.860341l138.646388,47.73442" transform="translate(-13.740499-42.364714)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.3"/>
											<path d="M241.03605,261.37205l-51-33.41488.0466-11.5029c.0256-6.32659.21688-24.490052.33163-24.604802q.11475-.11475,102.685341,60.325599L292.03606,294.78693l-51-33.41488Z" transform="translate(-13.740499-42.364714)" fill="#b6b6b6" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
											<path d="M300.290606,253.219412l145.564409-49.855916q-1.963433,44.134117-2.073831,44.241727c-.195474.19051-144.535863,51.095772-144.535863,51.095772" transform="translate(-14.656238-42.063856)" fill="#dedede" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
											<path d="M201.758421,237.553578l116.800285-30.656019q123.670585,42.163322,123.560187,42.270932c-.195474.19051-138.328898,47.531833-138.328898,47.531833" transform="translate(-20.275769-91.851013)" fill="#dedede" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										</g>
									</g>
									<g id="eIZHlkQSopD191_to" transform="translate(158.408461,-95.253131)">
										<g transform="translate(-314.511369,-137.437729)">
											<path d="M179.55601,143.92247l117.5444-54.607238L445.18784,134.20423l-1.38832,52.29338-109.67725,64.78825-153.64071-53.68169Z" transform="translate(-6.104343-33.069716)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.8"/>
											<path d="M182.33265,143.92247L334.58504,195.2903l-1.38832,57.38388v0v0v0" transform="translate(-6.104343-33.069716)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.9"/>
											<path d="M445.65061,134.66701L334.58504,196.21585v0" transform="translate(-6.104343-33.069716)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.8"/>
											<path d="M262.19615,167.5467c-39.81397-13.45075-72.3895-24.5517-72.39005-24.66877s24.19918-11.45565,53.7772-25.19684l53.77822-24.983994l69.52353,21.059824c38.23794,11.58291,70.118408,21.458821,70.543388,21.595181-.792612.447114-102.102598,56.693379-102.365408,56.678179s-33.0529-11.03282-72.86688-24.48358Z" transform="translate(-6.104343-33.069716)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
											<path d="M336.65212,239.42097c.12543-3.78465.39875-14.51794.60739-23.85175s.40821-17.08608.4435-17.22726c.0687-.27483,103.93805-57.91472,104.09028-57.76249.0498.0499-.14468,8.35159-.43229,18.44831s-.52519,19.97314-.52797,21.9476l-.005,3.58993-51.35363,30.32506c-28.2445,16.67879-51.73538,30.56958-52.20196,30.86842l-.84833.54337.22805-6.88119Z" transform="translate(-6.104343-33.069716)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
											<path d="M295.51755,234.45216c-18.76485-6.58859-35.47025-12.44128-37.12311-13.00598s-17.88096-6.23192-36.06244-12.59381-34.33004-12.00182-35.88567-12.53319l-2.82843-.96613-.41681-23.82871c-.22924-13.10579-.37021-23.87531-.31326-23.93225.11432-.11432,148.07361,49.7441,148.30809,49.97596.16026.15846-.5512,33.97495-.9087,43.19185-.12256,3.15989-.31935,5.72865-.43731,5.70837s-15.56752-5.42753-34.33236-12.01611Z" transform="translate(-6.104343-33.069716)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										</g>
									</g>
								</svg>
				<div>
					Loading...
				</div>
			</div>
		</div>
	</section>
</template>

<style>
/* the loading icon's animation, which the drawing carried in its own <style>; a template cannot */
#eIZHlkQSopD21_to {animation: eIZHlkQSopD2_to__to 2400ms linear infinite normal forwards}
										@keyframes eIZHlkQSopD2_to__to { 0% {transform: translate(156.137404px,-68.747306px)} 25% {transform: translate(158.448219px,236.280287px)} 100% {transform: translate(158.448219px,236.280287px)}}
										#eIZHlkQSopD101_to {animation: eIZHlkQSopD10_to__to 2400ms linear infinite normal forwards}
										@keyframes eIZHlkQSopD10_to__to { 0% {transform: translate(159.586113px,-65.806554px)} 33.333333% {transform: translate(159.586113px,-65.806554px)} 58.333333% {transform: translate(161.896928px,183.761477px)} 100% {transform: translate(161.896928px,183.761477px)}}
										#eIZHlkQSopD191_to {animation: eIZHlkQSopD19_to__to 2400ms linear infinite normal forwards}
										@keyframes eIZHlkQSopD19_to__to { 0% {transform: translate(158.408461px,-95.253131px)} 66.666667% {transform: translate(158.408461px,-95.253131px)} 91.666667% {transform: translate(157.253053px,102.899263px)} 100% {transform: translate(157.253053px,102.899263px)}}
</style>
