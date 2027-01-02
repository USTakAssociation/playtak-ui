<script setup lang="ts">
// A drop-down of looks, each with a picture.
import Button from '../../shared/ui/Button.vue';
import type {StyleValue}from 'vue';
import Menu from '../../shared/ui/Menu.vue';

export interface StyleItem{
	id: string;
	// the option's element id
	elementId: string;
	name: string;
	// a square picture of the look; none shows just the name
	picture?: StyleValue;
	deletable?: boolean;
}

defineProps<{
	buttonId: string;
	listId: string;
	label: string;
	items: StyleItem[];
	chosen: string | null;
	// the options' text alone, as the 2D themes are
	plain?: boolean;
}>();
const emit = defineEmits<{choose: [id: string]; delete: [id: string]}>();
</script>

<template>
	<Menu :id="listId" tag="ul">
		<template #toggle="toggle">
			<Button :id="buttonId" v-bind="toggle" class="select dropdown-toggle form-control text-align--left">{{ label }}</Button>
		</template>
		<li v-for="item of items" :key="item.id" class="style-menu__option">
			<Button variant="transparent"
				:id="item.elementId"
				class="dropdown-item"
				:class="{'display--flex gap--8 align-items--center': !plain, 'style-menu__item--active': item.id === chosen}"
				@click.prevent="emit('choose', item.id)"
			>
				<template v-if="item.picture">
					<div :style="item.picture"></div>
					<div>{{ item.name }}</div>
				</template>
				<template v-else>{{ item.name }}</template>
			</Button>
			<Button variant="transparent" v-if="item.deletable" type="button" :aria-label="`Delete ${item.name}`" @click="emit('delete', item.id)">
				<svg viewBox="0 0 24 24" fill="none"><g fill="none" stroke="var(--primary-stroke-color)"><path d="M10 11V17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M14 11V17" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M4 7H20" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M6 7H12H18V18C18 19.6569 16.6569 21 15 21H9C7.34315 21 6 19.6569 6 18V7Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /><path d="M9 5C9 3.89543 9.89543 3 11 3H13C14.1046 3 15 3.89543 15 5V7H9V5Z" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></g></svg>
			</Button>
		</li>
	</Menu>
</template>

<style scoped>
.style-menu__option {
	display: flex;
}
.style-menu__item--active {
	background-color: var(--highlight-bg-color);
}
</style>
