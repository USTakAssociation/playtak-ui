// window.playtakSettings: the settings store as the old scripts reach it, in place of reading and
// writing localStorage. Deleted with them.
import type {Pinia}from 'pinia';
import {useSettingsStore}from '../features/settings/store.ts';
import {defaults, type LightName, type SettingName, type Settings}from '../features/settings/schema.ts';

declare global{
	interface Window{playtakSettings: ReturnType<typeof makeBridge>}
}

export function installSettingsBridge(pinia: Pinia){
	window.playtakSettings = makeBridge(pinia);
}

function makeBridge(pinia: Pinia){
	const settings = useSettingsStore(pinia);
	return {
		get: <K extends SettingName>(name: K): Settings[K] => settings.values[name],
		set<K extends SettingName>(name: K, value: Settings[K]){
			settings.values[name] = value;
		},
		setLight(name: LightName, value: number){
			settings.values.lighting[name] = value;
		},
		setGroupOpen(name: string, open: boolean){
			settings.values.settingsGroups[name] = open;
		},
		resetLighting(){
			settings.values.lighting = defaults().lighting;
		},
		resetAll: () => settings.resetAll(),
		exportFile: () => settings.exportFile(),
		importFile: (text: string) => settings.importFile(text)
	};
}
