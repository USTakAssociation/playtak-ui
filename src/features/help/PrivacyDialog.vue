<script setup lang="ts">
import AppDialog from '../../shared/ui/AppDialog.vue';
</script>

<template>
	<AppDialog id="privacy-modal" size="md">
		<template #title>Privacy Policy</template>
		<ul>
			<li>
				All online games are recorded and available for viewing
				<a target="_blank" href="games">here</a> and includes player names
			</li>
			<li>IP addresses will be logged for abuse control</li>
			<li>Only email addresses, passwords, IP addresses will remain private on the server</li>
			<li>We also use google analytics for usage tracking purposes and do not share any data with any thirdparties.</li>
		</ul>
	</AppDialog>
</template>
