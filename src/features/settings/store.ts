import {defineStore}from 'pinia';
import {reactive, watch}from 'vue';
import {defaults, migrate, validate, type Settings}from './schema.ts';

// Saved as {version, values}, with only the values that differ from their defaults, so a default
// changed in a later release still reaches everyone who never chose otherwise.
export const STORAGE_KEY = 'playtak.settings';
const VERSION = 1;

export const useSettingsStore = defineStore('settings', () => {
	const values = reactive(load()) as Settings;
	// straight away, not at the next tick: the page may reload right after a change
	watch(values, () => save(values), {deep: true, flush: 'sync'});

	function resetAll(){
		Object.assign(values, defaults());
	}

	// every setting, defaults too, so a shared file shows each value there is to change
	function exportFile(): string{
		const sorted = Object.fromEntries(Object.entries(values).sort(([a], [b]) => a.localeCompare(b)));
		return JSON.stringify({version: VERSION, values: sorted}, null, 2);
	}

	// Replaces every setting with those in an exported file, from this version or from before it.
	// Returns false, changing nothing, if the text is not a settings file.
	function importFile(text: string): boolean{
		let file: unknown;
		try{
			file = JSON.parse(text);
		}
		catch{
			return false;
		}
		if(!file || typeof file !== 'object' || Array.isArray(file)){return false;}
		const record = file as Record<string, unknown>;
		Object.assign(values, defaults(), 'version' in record ? validate(record.values) : migrate(record));
		return true;
	}

	return {values, resetAll, exportFile, importFile};
});

function load(): Settings{
	const saved = localStorage.getItem(STORAGE_KEY);
	if(saved !== null){
		try{
			return {...defaults(), ...validate(JSON.parse(saved).values)};
		}
		catch{
			return defaults();
		}
	}
	// the first visit since version 1: the settings come from the keys they were saved under before
	// (which are left as they are, so an older build still finds them)
	const old = Object.fromEntries(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)]));
	const values = {...defaults(), ...migrate(old)};
	save(values);
	return values;
}

function save(values: Settings){
	const base = defaults() as Record<string, unknown>;
	const changed = Object.entries(values).filter(([name, value]) => JSON.stringify(value) !== JSON.stringify(base[name]));
	localStorage.setItem(STORAGE_KEY, JSON.stringify({version: VERSION, values: Object.fromEntries(changed)}));
}
