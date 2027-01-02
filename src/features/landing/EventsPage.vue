<script setup lang="ts">
// The events on a page of their own (/events), as the header's Events opens them.
import PageLayer from '../../shared/ui/PageLayer.vue';
import LandingEvents from './LandingEvents.vue';
</script>

<template>
	<PageLayer>
		<LandingEvents :closable="false" />
	</PageLayer>
</template>
