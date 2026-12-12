// Which dialogs are open, by id; each dialog follows it.
import {reactive}from 'vue';

export const openDialogs = reactive(new Set<string>());

export function showDialog(id: string){
	openDialogs.add(id);
}

export function hideDialog(id: string){
	openDialogs.delete(id);
}
