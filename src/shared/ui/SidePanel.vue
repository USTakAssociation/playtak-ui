<script setup lang="ts">
// A panel docked to one side of the page, shown by v-model, with an optional arrow tab on its edge.
// Attributes (id, class, style) go on the panel.
import ArrowIcon from '../icons/ArrowIcon.vue';

defineOptions({inheritAttrs: false});
const open = defineModel<boolean>({required: true});
// width: the panel's outer width, where the tab sits while open
defineProps<{side: 'left' | 'right'; width?: number; tab?: {id: string; arrowId: string; title: string}}>();
</script>

<template>
	<div
		v-if="tab"
		:id="tab.id"
		class="side-panel__tab display--flex align-items--center"
		:class="`side-panel__tab--${side}`"
		:style="{[side]: open ? `${width}px` : '0px'}"
		data-toggle="tooltip" data-placement="auto" :title="tab.title"
		@click="open = !open"
	>
		<!-- points into the page while open on the left, out while open on the right -->
		<ArrowIcon :id="tab.arrowId" class="side-panel__arrow" :class="{'side-panel__arrow--turned': open === (side === 'left')}" />
	</div>
	<div v-bind="$attrs" :hidden="!open"><slot /></div>
</template>

<style scoped>
.side-panel__tab {
	position: absolute;
	top: 25vh;
	border-radius: 2px;
	text-align: center;
	background-color: var(--secondary-bg-color);
	width: 20px;
	cursor: pointer;
	height: 40px;
}
.side-panel__tab--left {
	border-top-right-radius: 6px;
	border-bottom-right-radius: 6px;
}
.side-panel__tab--right {
	border-top-left-radius: 6px;
	border-bottom-left-radius: 6px;
}
.side-panel__arrow {
	fill: var(--primary-fill-color);
}
.side-panel__arrow--turned {
	transform: rotate(180deg);
}
</style>
