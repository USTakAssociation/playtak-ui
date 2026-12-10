// Which dialogs are open, by id. A dialog opens and closes itself to match; anything may ask.
import {reactive}from 'vue';

export const openDialogs = reactive(new Set<string>());

export function showDialog(id: string){
	openDialogs.add(id);
}

export function hideDialog(id: string){
	openDialogs.delete(id);
}
