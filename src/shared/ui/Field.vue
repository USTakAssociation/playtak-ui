<script setup lang="ts">
// A labelled form control in the site's looks; the control is the slot. With for, the label sits
// above the control it names; without, it wraps the control. Other attributes, such as a help text's
// tooltip, go on the group.
const props = defineProps<{label: string; for?: string}>();
</script>

<template>
	<div class="form-group">
		<template v-if="props.for">
			<label :for="props.for">{{ label }}</label>
			<slot />
		</template>
		<label v-else>{{ label }} <slot /></label>
	</div>
</template>
