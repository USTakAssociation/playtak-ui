<script setup lang="ts">
// The landing page over the board: the PlayTak logo with the buttons to play, sign up or log in and
// the forms for those, the link to learn Tak, the upcoming events and the footer. The session store
// sends the forms and says what shows.
import Button from '../../shared/ui/Button.vue';
import Field from '../../shared/ui/Field.vue';
import Input from '../../shared/ui/Input.vue';
import LandingEvents from './LandingEvents.vue';
import {reactive}from 'vue';
import {useSessionStore}from '../session/store.ts';

const session = useSessionStore();
const form = reactive({
	signUp: {name: '', email: '', retyped: ''},
	logIn: {name: '', password: '', keep: false},
	sendToken: {name: '', email: ''},
	reset: {name: '', token: '', password: '', retyped: ''}
});
</script>

<template>
	<Teleport to="#landing-slot">
<div v-show="session.landing" id="landing" class="landing">
	<div class="landing-wrapper flex flex-column flex-space-between">
		<div class="wrapper">
			<!-- hero section -->
			<div class="header flex flex-center flex-align-center width--100">
				<div class="hero flex flex-center flex-wrap gap--32">
					<div class="playtak-logo">
						<!-- Playtak logo -->
						<svg viewBox="1.557 0.657 156.84 85.815">
							<g transform="matrix(1, 0, 0, 1, -22.049961, -66.840012)">
								<g stroke="#000" stroke-width=".63283">
								<path d="m77.739 107.8h-20.183a0.026458 0.026458 45 0 1-0.02646-0.0265v-34.35a0.026458 0.026458 135 0 1 0.02646-0.02646h7.1822a0.026458 0.026458 45 0 1 0.02646 0.02646v27.696a0.026458 0.026458 45 0 0 0.02646 0.0265h12.948a0.026458 0.026458 45 0 1 0.02646 0.0265v6.6012a0.026458 0.026458 135 0 1-0.02646 0.0265z"/>
								<path d="m111.85 107.78h-7.7282a0.35868 0.35868 36.414 0 1-0.34269-0.25279l-1.9861-6.4275a0.35868 0.35868 36.414 0 0-0.34269-0.25279h-10.952a0.35868 0.35868 143.59 0 0-0.3427 0.25279l-1.9861 6.4275a0.35868 0.35868 143.59 0 1-0.3427 0.25279h-7.5203a0.19066 0.19066 54.223 0 1-0.18086-0.25099l11.272-33.795a0.36717 0.36717 144.22 0 1 0.3483-0.25099h8.6642a0.36717 0.36717 35.777 0 1 0.3483 0.25099l11.272 33.795a0.19066 0.19066 125.78 0 1-0.18086 0.25099zm-12.148-13.474-3.6499-11.794a0.081878 0.081878 1.7004e-5 0 0-0.15644 0l-3.6499 11.794a0.19508 0.19508 53.598 0 0 0.18636 0.25276h7.0835a0.19508 0.19508 126.4 0 0 0.18636-0.25276z"/>
								<path d="m137.14 73.541-11.74 20.586a0.99806 0.99806 104.85 0 0-0.13107 0.49442v12.749a0.26458 0.26458 135 0 1-0.26458 0.26458h-7.8657a0.26458 0.26458 45 0 1-0.26458-0.26458v-12.334a1.0009 1.0009 75.193 0 0-0.13075-0.4946l-11.937-21.001a0.15395 0.15395 120.19 0 1 0.13383-0.23002h9.0025a0.43974 0.43974 31.034 0 1 0.38851 0.23376l6.7916 12.81a0.13787 0.13787 179.59 0 0 0.24452-0.0017l6.5578-12.807a0.43274 0.43274 148.56 0 1 0.38517-0.2355h8.6964a0.1537 0.1537 59.847 0 1 0.13351 0.22984z"/>
								</g>
								<path transform="matrix(.26458 0 0 .26458 -2.4147 48.761)" d="m113.38 94.917v126.51a2.6458 2.6458 45 0 0 2.6458 2.6458h27.154a2.6458 2.6458 135 0 0 2.6458-2.6458v-37.64a2.6458 2.6458 135 0 1 2.6458-2.6458h14.904c1.4612 0 3.8307 5e-3 5.2913-0.038 6.8665-0.20049 12.824-1.1945 17.874-2.9811 1.3773-0.48729 3.5556-1.4254 4.8653-2.073 4.5065-2.2283 8.6838-5.1621 12.532-8.8022 1.0615-1.0041 2.7066-2.7128 3.6321-3.8432 2.3116-2.8231 4.2282-6.0598 5.7498-9.7104 0.56214-1.3486 1.3434-3.5874 1.7566-4.9888 1.1806-4.0038 1.8753-8.066 2.0831-12.186 0.0736-1.4592 0.0734-3.83 0.0102-5.2898-0.23528-5.4297-1.2076-10.265-2.9164-14.505-0.5461-1.355-1.5941-3.4842-2.331-4.7457-2.127-3.6412-4.8613-6.7939-8.2028-9.4587-1.1422-0.9109-3.1002-2.2506-4.3567-2.9961-2.9879-1.7728-6.2681-3.2123-9.8409-4.319-1.3957-0.43232-3.689-1.0338-5.1177-1.3397-4.3056-0.92184-9.2984-1.4446-14.978-1.5668-1.4609-0.03143-3.8302-0.02795-5.2915-0.02795h-48.109a2.6458 2.6458 135 0 0-2.6458 2.6458z" stroke-width="0"/>
								<g stroke="#000" stroke-width="0">
								<g transform="scale(.99295 1.0071)" aria-label="T">
									<path d="m56.972 113.92h-12.306v30.371h-4.5799v-30.371h-12.306v-4.071h29.191z"/>
								</g>
								<g transform="matrix(.99295 0 0 1.0071 -.85833 0)" aria-label="A">
									<path d="m89.263 144.12h-4.8806l-3.3771-9.5993h-14.896l-3.3771 9.5993h-4.6493l12.537-34.442h6.1065zm-9.6687-13.532-6.0371-16.909-6.0603 16.909z"/>
								</g>
								<g transform="scale(.99295 1.0071)" aria-label="K">
									<path d="m122.92 144.02h-5.9446l-13.624-15.336-3.4234 3.6547v11.681h-4.5799v-34.442h4.5799v17.973l16.724-17.973h5.5514l-15.382 16.192z"/>
								</g>
								</g>
								<g clip-rule="evenodd" fill-rule="evenodd" stroke-linecap="round" stroke-linejoin="round">
								<path d="m151.07 121.25 25.616 11.404a0.069837 0.069837 90.252 0 1-5.6e-4 0.12784l-24.632 10.707a0.36069 0.36069 0.26247 0 1-0.29059-1e-3l-25.345-11.294a0.070607 0.070607 90.04 0 1 1e-4 -0.12903l24.361-10.815a0.3571 0.3571 0.030269 0 1 0.29013 1.5e-4zm1.1297 22.175 24.341-10.58c0.0804-0.035 0.24922-0.0939 0.28066-0.0226 0.0124 0.0282 0.0105 0.1259 0.0105 0.21358v8.0358c0 0.0877-2e-3 0.23654-0.0538 0.3053-0.0396 0.0524-0.15702 0.10381-0.23743 0.13876l-24.34 10.58c-0.0804 0.035-0.24922 0.0939-0.28066 0.0226-0.0124-0.0282-0.0105-0.1259-0.0105-0.21358v-8.0358c0-0.0877 2e-3 -0.23654 0.0538-0.3053 0.0396-0.0524 0.15702-0.10381 0.23743-0.13876zm-25.636-11.167 25.055 11.165c0.0801 0.0357 0.21521 0.0978 0.25735 0.17306 0.0323 0.0576 0.0327 0.186 0.0327 0.27368v8.0353c0 0.0877-0.0138 0.26637-0.0915 0.26554-0.0304-3.3e-4 -0.11844-0.0416-0.19852-0.0773l-25.055-11.165c-0.0801-0.0357-0.21521-0.0978-0.25735-0.17307-0.0322-0.0576-0.0326-0.18598-0.0326-0.27366v-8.0353c0-0.0877 0.0138-0.26637 0.0915-0.26553 0.0304 3.2e-4 0.11842 0.0416 0.1985 0.0773z" stroke="#fff" stroke-miterlimit="3" stroke-width=".61358"/>
								<path d="m128.4 123.12 28.147-8.791a0.42592 0.42592 6.1568 0 1 0.33773 0.0364l20.069 11.428a0.080096 0.080096 96.271 0 1-0.0161 0.14616l-28.182 8.6781a0.43033 0.43033 6.1708 0 1-0.33828-0.0366l-20.034-11.315a0.08015 0.08015 96.056 0 1 0.0155-0.14629zm20.463 11.459 27.949-8.6004c0.0978-0.0301 0.30227-0.0492 0.30345 0.037 1e-5 1e-3 1e-5 0.0849 1e-5 0.18714v7.7188c0 0.10229-6e-3 0.28682-0.0893 0.33916-0.0192 0.012-0.11643 0.0416-0.2142 0.0717l-27.949 8.6004c-0.0978 0.0301-0.30227 0.0492-0.30345-0.037-1e-5 -1e-3 -1e-5 -0.0848-1e-5 -0.18714v-7.7188c0-0.10229 6e-3 -0.28682 0.0892-0.33916 0.0192-0.0121 0.0372-0.0173 0.0372-0.0173zm-20.248-11.182 19.553 11.054c0.089 0.0503 0.23626 0.13423 0.29551 0.21666 0.0204 0.0284 0.0383 0.059 0.0529 0.0907 0.0425 0.0921 0.0431 0.26147 0.0431 0.36376v7.482c0 0.10229 9e-3 0.30211-0.0794 0.34021-0.0772 0.0333-0.22307-0.0614-0.31212-0.11178l-19.553-11.054c-0.089-0.0503-0.23626-0.13424-0.29551-0.21666-0.0204-0.0284-0.0383-0.059-0.0529-0.0907-0.0425-0.0921-0.0431-0.26147-0.0431-0.36376v-7.482c0-0.10229-9e-3 -0.30211 0.0795-0.34021 0.0772-0.0333 0.22305 0.0614 0.3121 0.11178z" fill="#fff" stroke="#020202" stroke-miterlimit="3" stroke-width=".60437"/>
								<path d="m148.03 106.16 29.135 9.4012a0.054244 0.054244 85.589 0 1 8e-3 0.10008l-20.458 10.292a0.32531 0.32531 175.42 0 1-0.24431 0.0196l-29.078-9.1977a0.054492 0.054492 85.166 0 1-8e-3 -0.10041l20.403-10.495a0.31855 0.31855 175.33 0 1 0.24354-0.0199zm8.8022 19.734 20.222-10.173c0.0653-0.0328 0.20591-0.0878 0.22916-0.0286 9e-3 0.0219 7e-3 0.10115 7e-3 0.17421v8.1563c0 0.0731-1e-3 0.19641-0.0426 0.25547-0.0322 0.0462-0.12846 0.0952-0.19373 0.12801l-20.222 10.173c-0.0653 0.0328-0.20591 0.0878-0.22916 0.0286-9e-3 -0.0219-7e-3 -0.10115-7e-3 -0.17421v-8.1563c0-0.0731 1e-3 -0.19641 0.0426-0.25547 0.0322-0.0462 0.12846-0.0952 0.19373-0.12801zm-29.314-9.0788 28.825 9.1179c0.0697 0.022 0.18897 0.0613 0.22578 0.1226 0.0265 0.0442 0.0265 0.14871 0.0265 0.22177v8.1313c0 0.0731-7e-3 0.21753-0.0726 0.22914-0.0292 5e-3 -0.11004-0.0223-0.1797-0.0443l-28.825-9.1179c-0.0697-0.022-0.18897-0.0613-0.22578-0.1226-0.0265-0.0442-0.0265-0.14871-0.0265-0.22177v-8.1313c0-0.0731 7e-3 -0.21753 0.0726-0.22914 0.0292-5e-3 0.11004 0.0223 0.1797 0.0443z" stroke="#fff" stroke-width=".60146"/>
								<g fill="#fff" stroke="#000" stroke-miterlimit="1.5" stroke-width=".61111">
									<path d="m152.23 69.06s8.3406 0.18079 10.376 3.7266c0 0 0.14352 0.74123-0.99245 1.3866 0 0 6.5194 4.3461 6.1352 7.5398l-6.7667 15.6 1.9849 2.7732s3.6409 1.5938 3.7894 4.7665c0 0-0.0366 1.8312-1.0827 2.9466 0 0 0.91216 1.9137 0.45111 4.7665 0 0-0.63624 5.7192-13.894 6.0665"/>
									<path d="m152.45 69.06s-8.3406 0.18079-10.376 3.7266c0 0-0.14352 0.74123 0.99245 1.3866 0 0-6.5194 4.3461-6.1352 7.5398l6.7667 15.6-1.9849 2.7732s-3.6409 1.5938-3.7894 4.7665c0 0 0.0366 1.8312 1.0827 2.9466 0 0-0.91215 1.9137-0.45111 4.7665 0 0 0.63624 5.7192 13.894 6.0665"/>
									<path d="m143.07 74.173s6.7432 1.612 18.766 0"/>
									<path d="m139.01 107.8s12.792 8.1395 26.886 0"/>
									<path d="m141.72 100.09s9.8596 4.4736 21.473 0"/>
									<path d="m143.7 97.313s7.8569 2.7042 17.503 0"/>
								</g>
								</g>
								<path d="m45.093 85.504-8.173 3.7483a0.50921 0.50921 32.681 0 1-0.72149-0.46286v-7.2327a0.50922 0.50922 147.32 0 1 0.72149-0.46286l8.173 3.7483a0.36403 0.36403 90 0 1 0 0.66178z" fill="#fff" stroke-width="0"/>
							</g>
						</svg>
					</div>
					<div class="hero-actions flex flex-column">
						<div v-show="session.waiting" id="loading" class="loading flex flex-column flex-align-center flex-center">
							<!-- Tak loading Icon -->
							<svg width="100px" viewBox="0 0 322 333" shape-rendering="geometricPrecision" text-rendering="geometricPrecision">
								<g id="eIZHlkQSopD2_to" transform="translate(156.137404,-68.747306)">
									<g transform="translate(-328.442978,-343.332138)">
										<path d="M311.446381,301.72814L181.86988,236.01434l2.31386,49.97951l127.26264,68.95321l127.26264-64.32548l1.703388-49.275111-130.605587-61.511321" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.7"/>
										<path d="M311.44638,355.87261l.92555-54.14447l126.33709-60.38167" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.7"/>
										<path d="M304.50478,298.48873l7.86715,3.70219v0" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
										<path d="M179.36093,233.226908l133.011002-53.461463" transform="translate(18.07172 50.165292)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="5.9"/>
										<path d="M187.338363,284.20992c-.23051-.0829-2.228383-42.73749-2.008763-42.86345q.0308-.0177,124.02725,62.94902-.936136,44.275504-.965667,45.250045" transform="translate(18.048442 50.165292)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										<path d="M314.73227,345.9967c.12149-2.12045,0-42.017209,0-42.89424c0-.50088,122.847671-57.824683,122.922361-57.749993.17823.17824-1.960741,43.183303-2.156441,43.339723-.0827.0661-18.84441,9.55605-41.6928,21.08885s-50.03661,25.26675-60.41827,30.51988l-18.87575,9.55113Z" transform="translate(18.07172 50.165292)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										<path d="M434.68067,364.075751c-.305236-.886472-128.722551-65.00629-127.707259-65.401108.669627-.260399,126.985102-50.461121,127.059792-50.386431.17823.17824,124.803949,58.488857,124.608249,58.645277" transform="translate(-105.162569-15.421729)" fill="#35478c" fill-rule="evenodd" stroke="#fff" stroke-width="0"/></g></g><g id="eIZHlkQSopD10_to" transform="translate(159.586113,-65.806554)"><g transform="translate(-303.926314,-203.923043)">
										<path d="M187.014758,186.782838l-.517148,42.752682l108.109762,71.013532l1.567488-50.188742-108.701804-62.808993" transform="translate(-13.591378-42.513835)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
										<path d="M167.171091,242.703479l128.427556-35.347092" transform="translate(3.765193-95.86076)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
										<path d="M296.63764,250.82309l148.5502-50.905058" transform="translate(-13.740499-42.364714)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.7"/>
										<path d="M296.63764,303.302978l148.5502-53.405438l3.23941-51.36783" transform="translate(-13.740499-42.364714)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.6"/>
										<path d="M311.115184,153.860341l138.646388,47.73442" transform="translate(-13.740499-42.364714)" fill="none" fill-rule="evenodd" stroke="#000" stroke-width="6.3"/>
										<path d="M241.03605,261.37205l-51-33.41488.0466-11.5029c.0256-6.32659.21688-24.490052.33163-24.604802q.11475-.11475,102.685341,60.325599L292.03606,294.78693l-51-33.41488Z" transform="translate(-13.740499-42.364714)" fill="#b6b6b6" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										<path d="M300.290606,253.219412l145.564409-49.855916q-1.963433,44.134117-2.073831,44.241727c-.195474.19051-144.535863,51.095772-144.535863,51.095772" transform="translate(-14.656238-42.063856)" fill="#dedede" fill-rule="evenodd" stroke="#fff" stroke-width="0"/>
										<path d="M201.758421,237.553578l116.800285-30.656019q123.670585,42.163322,123.560187,42.270932c-.195474.19051-138.328898,47.531833-138.328898,47.531833" transform="translate(-20.275769-91.851013)" fill="#dedede" fill-rule="evenodd" stroke="#fff" stroke-width="0"/></g></g><g id="eIZHlkQSopD19_to" transform="translate(158.408461,-95.253131)"><g transform="translate(-314.511369,-137.437729)">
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
						<div v-show="session.panel === 'actions'" id="hero-actions" class="flex flex-column">
							<!-- action buttons -->
							<Button v-show="session.status !== 'out'" id="play-button" pill class="margin-bottom--8 flex flex-center flex-align-center" @click="session.landing = false">Play</Button>
							<Button v-show="session.status === 'out'" id="signup-button" variant="primary" pill class="margin-bottom--8 flex flex-center flex-align-center" @click="session.show('signUp')">Sign Up</Button>
							<Button v-show="session.status === 'out'" id="landing-login-button" pill class="margin-bottom--8 flex flex-center flex-align-center" @click="session.show('logIn')">Log In</Button>
							<Button variant="primary" pill class="margin-bottom--8 flex flex-center flex-align-center" href="https://discord.gg/2xEt42X" target="_blank" rel="noopener noreferrer">
								<!-- Apache Icon https://www.svgrepo.com/svg/504277/discord -->
								<svg class="" viewBox="0 0 192 192" fill="none">
									<g fill="none" stroke="white">
										<path stroke-linecap="round" stroke-linejoin="round" stroke-width="12" d="m68 138-8 16c-10.19-4.246-20.742-8.492-31.96-15.8-3.912-2.549-6.284-6.88-6.378-11.548-.488-23.964 5.134-48.056 19.369-73.528 1.863-3.334 4.967-5.778 8.567-7.056C58.186 43.02 64.016 40.664 74 39l6 11s6-2 16-2 16 2 16 2l6-11c9.984 1.664 15.814 4.02 24.402 7.068 3.6 1.278 6.704 3.722 8.567 7.056 14.235 25.472 19.857 49.564 19.37 73.528-.095 4.668-2.467 8.999-6.379 11.548-11.218 7.308-21.769 11.554-31.96 15.8l-8-16m-68-8s20 10 40 10 40-10 40-10"/>
										<ellipse cx="71" cy="101" rx="13" ry="15" fill="white" />
										<ellipse cx="121" cy="101" rx="13" ry="15" fill="white" />
									</g>
								</svg>
								Find Players
							</Button>
							<div v-show="session.status === 'out'" id="action-links" class="flex flex-space-between">
								<div class="font-small padding--8">
									<a href="#" @click.prevent="session.guestLogIn()" data-toggle="tooltip" data-placement="auto" title="As guest you will be able to play, but you will not be rated or have a permanent user name">
										Play as Guest
									</a>
								</div>
								<div class="font-small padding--8">
									<a href="#" @click.prevent="session.landing = false">
										Play Scratch
									</a>
								</div>
							</div>
						</div>
						<!-- sign up -->
						<div v-show="session.panel === 'signUp'" id="sign-up" class="fade-in--right flex flex-column">
							<form role="form" @submit.prevent>
								<Field label="Username" for="register-username" data-toggle="tooltip" data-placement="auto" title="4 to 16 characters, use numbers, letters and underscore">
									<Input id="register-username" v-model="form.signUp.name" type="text" />
								</Field>
								<Field label="Email address:" for="register-email">
									<Input id="register-email" v-model="form.signUp.email" type="email" />
								</Field>
								<Field label="Re-type Email address:" for="retype-register-email">
									<Input id="retype-register-email" v-model="form.signUp.retyped" type="email" />
								</Field>
								<div class="flex flex-space-between">
									<Button type="submit" variant="primary" pill class="flex flex-center flex-align-center" @click="session.register(form.signUp.name, form.signUp.email, form.signUp.retyped)">Sign up</Button>
									<Button type="reset" pill class="flex flex-center flex-align-center" @click="session.show('actions')">Cancel</Button>
								</div>
							</form>
						</div>
						<!-- login -->
						<div v-show="session.panel === 'logIn'" id="landing-login" class="fade-in--right">
							<div class="flex--1">
								<span v-show="session.loginError" id="login-error" class="text-error">
									Incorrect username or password.
								</span>
								<form role="form" @submit.prevent="session.logIn(form.logIn.name, form.logIn.password, form.logIn.keep)">
									<Field label="Username" for="login-username">
										<Input id="login-username" v-model="form.logIn.name" type="text" />
									</Field>
									<Field label="Password:" for="login-pwd">
										<Input id="login-pwd" v-model="form.logIn.password" type="password" />
									</Field>
									<div class="checkbox">
										<label>
											<input id="keeploggedin" v-model="form.logIn.keep" type="checkbox" />
											Keep me logged in
										</label>
									</div>
									<div class="flex flex-space-between">
										<Button type="submit" variant="primary" pill class="flex flex-center flex-align-center">Log In</Button>
										<Button type="reset" pill class="flex flex-center flex-align-center" @click="session.show('actions')">Cancel</Button>
									</div>
								</form>
								<br />
								<a href="#" @click.prevent="session.show('sendToken')">Forgot password?</a>
							</div>
						</div>
						<!-- forgot password -->
						<div v-show="session.panel === 'sendToken' || session.panel === 'resetPassword'" id="forgot-password" class="fade-in--right">
							<div v-show="session.panel === 'sendToken'" id="send-token" class="flex--1">
								<form role="form" @submit.prevent>
									<Field label="Username" for="resettoken-username">
										<Input id="resettoken-username" v-model="form.sendToken.name" type="text" />
									</Field>
									<Field label="Email address:" for="resettoken-email">
										<Input id="resettoken-email" v-model="form.sendToken.email" type="email" />
									</Field>
									<div id="token-error" style="display: none"></div>
									<div class="flex flex-space-between flex-wrap gap--8">
										<Button type="submit" variant="primary" pill class="flex flex-center flex-align-center" @click="session.sendResetToken(form.sendToken.name, form.sendToken.email)">Send token</Button>
										<Button type="reset" pill class="flex flex-center flex-align-center" @click="session.show('logIn')">Cancel</Button>
									</div>
								</form>
							</div>
							<div v-show="session.panel === 'resetPassword'" id="reset-password">
								<div>
									<p>Please check your email for the reset token.</p>
									<form role="form" @submit.prevent="session.resetPassword(form.reset.name, form.reset.token, form.reset.password, form.reset.retyped)">
										<Field label="Username" for="resetpwd-username">
											<Input id="resetpwd-username" v-model="form.reset.name" type="text" />
										</Field>
										<Field label="Token" for="resetpwd-token">
											<Input id="resetpwd-token" v-model="form.reset.token" type="text" />
										</Field>
										<Field label="New password:" for="reset-new-pwd">
											<Input id="reset-new-pwd" v-model="form.reset.password" type="password" />
										</Field>
										<Field label="Retype New password:" for="reset-retype-new-pwd">
											<Input id="reset-retype-new-pwd" v-model="form.reset.retyped" type="password" />
										</Field>
										<Button type="submit" variant="primary" pill class="flex flex-center flex-align-center">Reset password</Button>
									</form>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
			<!-- Learn Tak -->
			<div class="scroll-mobile font-small right padding--8">Scroll down &#8595;</div>
			<section class="parallax">
				<div class="parallax-inner flex flex-center flex-align-center gap--32 width--100">
					<h2 class="heading-text text-center padding--8">
						<a href="https://ustak.org/play-beautiful-game-tak/" target="_blank" rel="noopener noreferrer">
							<!-- MIT Icon https://www.svgrepo.com/svg/450161/graduation-cap -->
							<svg class="icon-40 verticle-align--bottom" viewBox="0 -3 24 24" id="meteor-icon-kit__regular-graduation-cap" fill="none">
								<path fill-rule="evenodd" clip-rule="evenodd" d="M3.41661 5.99993L12 9.9015L20.5834 5.99993L12 2.09839L3.41661 5.99993zM0 5.99993C0 5.63356 0.195399 5.2672 0.586197 5.08956L11.1724 0.27766C11.6982 0.03863 12.3018 0.03863 12.8276 0.27766L23.4138 5.08956C24.1954 5.44483 24.1954 6.555 23.4138 6.9103L20 8.462V12.724C20 13.0995 19.8943 13.4675 19.6949 13.7858C18.1427 16.2633 15.5333 17.4999 12 17.4999C8.46671 17.4999 5.85733 16.2633 4.30518 13.7859C4.10583 13.4677 4.00009 13.0998 4 12.7241V8.462L2 7.5529V10.4999C2 11.0522 1.55228 11.4999 1 11.4999C0.447715 11.4999 0 11.0522 0 10.4999V5.99993zM18 9.3711L12.8276 11.7222C12.3018 11.9612 11.6982 11.9612 11.1724 11.7222L6.00001 9.3711L6.00004 12.724C7.15854 14.5732 9.11408 15.4999 12 15.4999C14.886 15.4999 16.8415 14.5732 18 12.724V9.3711z"/>
							</svg>
							Learn to <span class="display--inline-block">play tak
							<!-- PD Icon https://www.svgrepo.com/svg/511427/arrow-right-363 -->
							<svg class="icon-40 verticle-align--bottom" viewBox="0 0 20 20">
								<g stroke="none" stroke-width="1" fill-rule="evenodd">
									<g transform="translate(-420.000000, -6559.000000)">
										<g transform="translate(56.000000, 160.000000)">
											<path d="M375.127681,6399.29274 C374.737008,6398.90242 374.104537,6398.90242 373.714864,6399.29274 C373.324191,6399.68307 373.324191,6400.31497 373.714864,6400.7043 L380.149475,6407.14215 C380.464211,6407.45661 380.241398,6408.00167 379.79677,6408.00167 L365.016149,6408.00167 C364.464611,6408.00167 364,6408.44091 364,6408.99195 L364,6408.99594 C364,6409.54699 364.464611,6409.99821 365.016149,6409.99821 L379.79677,6409.99821 C380.241398,6409.99821 380.464211,6410.52829 380.149475,6410.84275 L373.68389,6417.29957 C373.293217,6417.68889 373.293217,6418.3188 373.68389,6418.70913 L373.68389,6418.70813 C374.073563,6419.09746 374.706034,6419.09746 375.096707,6418.70713 L383.41474,6410.39652 L383.41474,6410.39652 C384.195087,6409.61687 384.195087,6408.35206 383.41474,6407.57241 C383.233892,6407.39272 374.946832,6399.11206 375.127681,6399.29274"></path>
										</g>
									</g>
								</g>
							</svg>
						</span>
						</a>
					</h2>
				</div>
			</section>
			<!-- Events and Matched -->
			<LandingEvents />
		</div>

		<div class="footer flex flex-column width--100 padding-top--32">
			<div class="bottom-credit flex flex-column flex-align-center width--100">
				<!-- powered by USTA -->
				<div class="usta-logo-small">
					<svg
						width="617.8125"
						height="508.125"
						viewBox="0 0 617.8125 508.125"
						sodipodi:docname="USTA Logo Vector.svg">
						<defs id="defs3489-1" />
						<g
							inkscape:groupmode="layer"
							id="layer3-1"
							inkscape:label="Board Trace"
							style="display:inline">
							<path
							style="display:inline;fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:7.19999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="M 5.5532787,216.57787 310.05806,4.6277322 611.7862,228.60997 301.72814,502.57172 Z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="M 503.49727,148.08743 C 195.2903,396.13388 192.95054,396.66421 192.95054,396.66421"
							inkscape:connector-curvature="0"
							sodipodi:nodetypes="cc" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="M 95.331284,302.65369 C 400.76161,74.969262 400.76161,74.043716 400.76161,74.043716"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="M 114.76776,139.75751 C 411.86817,402.6127 414.64481,406.31489 414.64481,406.31489"
							inkscape:connector-curvature="0"
							sodipodi:nodetypes="cc" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.9000001;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="M 212.8716,71.267155 C 516.24124,315.03774 515.30779,314.10732 515.30779,314.10732"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 136.66901,339.01175 c -1.85923,-1.79557 -3.3918,-3.27607 -3.40572,-3.29001 l -0.0253,-0.0254 0.0404,0.002 0.0405,0.002 3.34358,3.22866 c 1.83897,1.77577 3.37124,3.25537 3.40504,3.28801 l 0.0615,0.0593 -0.0398,-1.2e-4 -0.0398,-1.2e-4 -3.38042,-3.26467 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 163.26198,178.11809 c -23.3007,-20.67411 -42.25127,-37.67763 -42.11237,-37.7856 0.1389,-0.10797 19.61961,-13.64168 43.29046,-30.07491 23.67085,-16.433234 44.35144,-30.85298 45.95686,-32.043883 l 2.91894,-2.165277 42.89561,34.31739 c 23.59258,18.87456 42.8956,34.67624 42.8956,35.11484 0,0.63628 -92.57794,70.35854 -93.28554,70.25517 -0.10706,-0.0156 -19.25886,-16.94362 -42.55956,-37.61773 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none"
							d="M 360.72262,185.11801 C 336.00026,165.26896 314.77733,148.2851 313.56054,147.3761 l -2.21235,-1.65272 42.52808,-31.82611 c 23.39044,-17.504358 43.67866,-33.030317 45.08492,-34.502128 1.80225,-1.886272 2.89632,-2.409881 3.70719,-1.774221 0.63269,0.49599 21.58627,16.001998 46.56348,34.457799 24.97721,18.45579 47.55571,35.19427 48.39352,36.02681 1.41152,1.40267 -3.23527,3.20454 -44.93872,36.65292 -24.75268,19.85297 -45.45701,36.17561 -46.0096,36.27253 -0.55259,0.0969 -21.2321,-16.06391 -45.95444,-35.91297 z"
							inkscape:connector-curvature="0"
							sodipodi:nodetypes="sscsssssscs" />
							<path
							style="fill:#7fb2f0;fill-opacity:1;stroke-width:6;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 401.85317,389.98279 c -6.06505,-5.46373 -28.95686,-25.89367 -50.87068,-45.39987 -21.91382,-19.50621 -39.84331,-35.88218 -39.84331,-36.39105 0,-1.63424 95.168,-77.59305 96.20898,-76.78967 18.26507,14.09616 102.31416,82.0029 102.1255,82.51142 -0.14714,0.39664 -20.88409,18.91704 -46.08209,41.15647 -25.198,22.23943 -46.87125,41.42789 -48.16279,42.64102 l -2.34824,2.2057 -11.02737,-9.93402 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#7fb2f0;fill-opacity:1;fill-rule:evenodd;stroke:#35478c;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 145.74841,347.96559 c -38.48321,-36.7744 -46.574565,-44.8303 -45.789839,-45.58916 0.524239,-0.50696 24.452049,-18.26175 53.172889,-39.45508 l 52.21972,-38.53332 2.58385,2.23671 c 1.42114,1.2302 22.16919,19.43193 46.10681,40.4483 23.9376,21.01636 44.2137,38.75134 45.05796,39.41104 0.84425,0.6597 1.37762,1.33228 1.18524,1.4946 -4.0873,3.44883 -107.35845,84.69177 -107.62585,84.66877 -0.0923,-0.008 -21.20214,-20.11477 -46.91078,-44.68186 z"
							inkscape:connector-curvature="0" />
						</g>
						<g
							inkscape:groupmode="layer"
							inkscape:label="Stack"
							style="display:inline">
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 179.55601,143.92247 117.5444,-54.607238 148.08743,44.888998 -1.38832,52.29338 -109.67725,64.78825 -153.64071,-53.68169 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.9000001;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 182.33265,143.92247 152.25239,51.36783 -1.38832,57.38388 0,0 0,0 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.80000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 445.65061,134.66701 -111.06557,61.54884 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.5999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 186.96038,199.91803 -0.46277,29.61749 108.75171,71.26708 0.92554,-50.44229 -39.33572,-26.37807"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 296.63764,250.82309 15.73429,-6.47883 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.5999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 295.71209,301.26537 149.47575,-51.36783 3.23941,-51.36783 -12.4535,-7.21957"
							inkscape:connector-curvature="0"
							sodipodi:nodetypes="cccc" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.30000019;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 436.39515,191.58811 11.56933,6.9416 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 245.96397,268.40847 -64.09409,-32.39413 2.31386,49.97951 127.26264,68.95321 127.26264,-64.32548 1.85109,-35.63353 0.16362,-3.43592"
							inkscape:connector-curvature="0"
							sodipodi:nodetypes="ccccccc" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.69999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 311.44638,355.87261 0.92555,-54.14447 55.07001,-25.45253"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.5999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 304.50478,298.48873 7.86715,3.70219 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:5.9000001;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 180.01878,235.55157 8.7927,-5.0905 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#ffffff;stroke-width:3.70000005;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 303.92632,303.46354 c -8.90839,3.35511 -8.90839,3.35511 -8.90839,3.35511 l 0,0 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#ffffff;stroke-width:3.0999999;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 181.63202,229.46796 c -6.36313,3.70219 -6.36313,3.70219 -6.36313,3.70219 l 0,0"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 247.78784,316.85362 c -32.96001,-17.87657 -60.05939,-32.55035 -60.22084,-32.6084 -0.23051,-0.0829 -2.45702,-42.77279 -2.2374,-42.89875 0.0308,-0.0177 13.27526,6.66447 29.43205,14.84924 l 29.37599,14.8814 25.57091,16.77628 c 14.064,9.22696 25.82335,16.75645 26.13189,16.73221 0.30855,-0.0243 1.8137,-0.54665 3.34478,-1.16088 4.20907,-1.68858 4.8277,-1.71445 7.70552,-0.32226 l 2.46611,1.19303 -0.19204,1.95236 c -0.10562,1.0738 -0.28148,10.46416 -0.3908,20.86747 -0.19263,18.32998 -0.33981,22.29185 -0.82688,22.2575 -0.1276,-0.009 -27.19928,-14.64264 -60.15929,-32.5192 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 314.73227,345.9967 c 0.12149,-2.12045 0.3256,-12.4183 0.45357,-22.88411 0.2303,-18.83431 0.24029,-19.03367 0.97718,-19.50925 0.40948,-0.26427 11.64279,-5.52103 24.96291,-11.68169 l 24.21841,-11.20121 35.85722,-12.33366 c 19.72148,-6.78351 35.91834,-12.27255 35.99303,-12.19786 0.17823,0.17824 -1.5007,32.34685 -1.6964,32.50327 -0.0827,0.0661 -18.84441,9.55605 -41.6928,21.08885 -22.84839,11.53281 -50.03661,25.26675 -60.41827,30.51988 l -18.87575,9.55113 0.2209,-3.85535 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 262.19615,167.5467 c -39.81397,-13.45075 -72.3895,-24.5517 -72.39005,-24.66877 -5.6e-4,-0.11707 24.19918,-11.45565 53.7772,-25.19684 l 53.77822,-24.983994 69.52353,21.059824 c 38.23794,11.58291 69.87124,21.1714 70.29622,21.30776 0.61437,0.19712 -9.71981,6.06165 -50.43385,28.62058 -28.16361,15.60497 -51.42158,28.36022 -51.68439,28.34502 -0.26281,-0.0152 -33.0529,-11.03282 -72.86688,-24.48358 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 336.65212,239.42097 c 0.12543,-3.78465 0.39875,-14.51794 0.60739,-23.85175 0.20863,-9.33381 0.40821,-17.08608 0.4435,-17.22726 0.0687,-0.27483 103.93805,-57.91472 104.09028,-57.76249 0.0498,0.0499 -0.14468,8.35159 -0.43229,18.44831 -0.28761,10.09673 -0.52519,19.97314 -0.52797,21.9476 l -0.005,3.58993 -51.35363,30.32506 c -28.2445,16.67879 -51.73538,30.56958 -52.20196,30.86842 l -0.84833,0.54337 0.22805,-6.88119 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 295.51755,234.45216 c -18.76485,-6.58859 -35.47025,-12.44128 -37.12311,-13.00598 -1.65286,-0.56471 -17.88096,-6.23192 -36.06244,-12.59381 -18.18149,-6.36188 -34.33004,-12.00182 -35.88567,-12.53319 l -2.82843,-0.96613 -0.41681,-23.82871 c -0.22924,-13.10579 -0.37021,-23.87531 -0.31326,-23.93225 0.11432,-0.11432 148.07361,49.7441 148.30809,49.97596 0.16026,0.15846 -0.5512,33.97495 -0.9087,43.19185 -0.12256,3.15989 -0.31935,5.72865 -0.43731,5.70837 -0.11795,-0.0203 -15.56752,-5.42753 -34.33236,-12.01611 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d=""
							inkscape:connector-curvature="0" />
							<path
							style="fill:#35478c;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 192.42897,237.96165 c -3.0667,-1.5538 -5.59025,-2.83951 -5.60788,-2.85715 -0.0324,-0.0323 1.28441,-0.80586 1.37182,-0.80586 0.0453,0 9.74996,6.33796 9.87127,6.44675 0.0375,0.0336 0.0375,0.0511 0,0.0473 -0.0327,-0.003 -2.5685,-1.27724 -5.63521,-2.83104 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#b6b6b6;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 241.03605,261.37205 -51,-33.41488 0.0466,-11.5029 c 0.0256,-6.32659 0.14044,-11.59679 0.25519,-11.71154 0.11475,-0.11475 14.99894,4.96036 33.07597,11.27802 l 32.86733,11.48665 18.25248,12.25303 18.25248,12.25303 -0.0707,8.84884 c -0.0389,4.86686 -0.20762,14.49089 -0.375,21.38673 l -0.30434,12.5379 -51,-33.41488 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#b6b6b6;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 288.54854,241.53323 c -4.64507,-3.12042 -8.41461,-5.70447 -8.37675,-5.74233 0.0913,-0.0913 24.15641,8.31116 24.15763,8.4348 10e-4,0.10503 -6.97721,3.00284 -7.19866,2.98935 -0.0752,-0.005 -3.93714,-2.5614 -8.58222,-5.68182 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#dedede;fill-opacity:1;fill-rule:evenodd;stroke:#ffffff;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none"
							d="m 298.73903,288.48305 c 0.25211,-4.37522 0.45982,-14.04531 0.46159,-21.48908 l 0.003,-13.53413 7.04229,-2.97163 7.04229,-2.97163 10.44287,3.64119 c 7.84342,2.73482 10.79881,3.47851 11.87282,2.98766 0.78647,-0.35943 13.66556,-7.88744 28.62022,-16.7289 l 27.19027,-16.07539 26.76763,-9.10237 26.76764,-9.10236 -0.41251,4.75472 c -0.22688,2.6151 -0.89806,12.54039 -1.49151,22.05619 -0.59345,9.51581 -1.16705,17.38952 -1.27465,17.49713 -0.19052,0.19051 -16.43832,5.80387 -61.95719,21.40522 -12.25062,4.19883 -35.33085,12.12392 -51.2894,17.61129 -15.95854,5.48738 -29.29193,9.97705 -29.62974,9.97705 -0.33831,0 -0.40831,-3.57335 -0.15584,-7.95496 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:#dedede;fill-opacity:1;fill-rule:evenodd;stroke:#35478c;stroke-width:0;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 418.4904,205.16886 c 0.26777,-0.30103 17.03021,-10.15772 17.27437,-10.15772 0.31534,0 4.68417,2.58489 4.69172,2.77593 0.005,0.11556 -9.91413,3.5045 -21.74403,7.42932 -0.20625,0.0684 -0.30618,0.047 -0.22206,-0.0475 z"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:0.5;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="m 295.78963,304.54454 c 7.71533,-2.67375 7.73823,-2.67375 7.73823,-2.67375"
							inkscape:connector-curvature="0" />
							<path
							style="fill:none;fill-rule:evenodd;stroke:#000000;stroke-width:6.19999981;stroke-linecap:butt;stroke-linejoin:miter;stroke-miterlimit:4;stroke-dasharray:none;stroke-opacity:1"
							d="M 448.83603,198.58901 C 391.3836,217.85767 388.82034,219.1172 388.82034,219.1172"
							inkscape:connector-curvature="0"
							sodipodi:nodetypes="cc" />
						</g>
					</svg>
				</div>
				<div>Powered by the <a href="http://ustak.org" target="_blank" rel="noopener noreferrer"><b>U.S. Tak Association</b></a></div>
			</div>
			<div class="footer-banner"></div>
		</div>
	</div>
</div>
	</Teleport>
</template>

<style>
/* the loading icon's animation, which the drawing carried in its own <style>; a template cannot */
#eIZHlkQSopD2_to {animation: eIZHlkQSopD2_to__to 2400ms linear infinite normal forwards}@keyframes eIZHlkQSopD2_to__to { 0% {transform: translate(156.137404px,-68.747306px)} 25% {transform: translate(158.448219px,236.280287px)} 100% {transform: translate(158.448219px,236.280287px)}} #eIZHlkQSopD10_to {animation: eIZHlkQSopD10_to__to 2400ms linear infinite normal forwards}@keyframes eIZHlkQSopD10_to__to { 0% {transform: translate(159.586113px,-65.806554px)} 33.333333% {transform: translate(159.586113px,-65.806554px)} 58.333333% {transform: translate(161.896928px,183.761477px)} 100% {transform: translate(161.896928px,183.761477px)}} #eIZHlkQSopD19_to {animation: eIZHlkQSopD19_to__to 2400ms linear infinite normal forwards}@keyframes eIZHlkQSopD19_to__to { 0% {transform: translate(158.408461px,-95.253131px)} 66.666667% {transform: translate(158.408461px,-95.253131px)} 91.666667% {transform: translate(157.253053px,102.899263px)} 100% {transform: translate(157.253053px,102.899263px)}}
</style>
