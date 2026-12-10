// window.playtakSettings: the settings store as the old scripts reach it, in place of reading and
// writing localStorage, and the settings drawer's link to the boards they still draw. Deleted with them.
import type {Pinia}from 'pinia';
import {watch}from 'vue';
import {useSettingsStore}from '../features/settings/store.ts';
import {connectBoard, drawer, type Color}from '../features/settings/drawer.ts';
import type {LightName, SettingName, Settings}from '../features/settings/schema.ts';

// the old scripts' functions the drawer calls
declare function setBoardMode(mode: '2d' | '3d'): void;
declare function toggleSettingsDrawer(): void;
declare function uploadPieceTexture(input: HTMLInputElement): void;
declare function deleteCustomPiece(id: string): void;
declare function uploadCustomPieces(color: Color, input: HTMLInputElement): Promise<void>;
declare function removeCustomPieces(color: Color): Promise<void>;
declare function uploadOverlay(input: HTMLInputElement): void;
declare function removeCustomOverlay(): void;
declare const server: {changepassword(current: string, next: string, retyped: string): void};

declare global{
	interface Window{playtakSettings: ReturnType<typeof makeBridge>}
}

export function installSettingsBridge(pinia: Pinia){
	window.playtakSettings = makeBridge(pinia);
	connectBoard({
		setBoardMode: (mode) => setBoardMode(mode),
		close: () => toggleSettingsDrawer(),
		uploadPieceTexture: (input) => uploadPieceTexture(input),
		deleteCustomPiece: (id) => deleteCustomPiece(id),
		uploadCustomPieces: (color, input) => void uploadCustomPieces(color, input),
		removeCustomPieces: (color) => void removeCustomPieces(color),
		uploadOverlay: (input) => uploadOverlay(input),
		removeCustomOverlay: () => removeCustomOverlay(),
		changePassword: (current, next, retyped) => server.changepassword(current, next, retyped)
	});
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
		// Calls back with the new value each time a setting changes, at once, as the old handlers ran
		onChange<K extends SettingName>(name: K, callback: (value: Settings[K], old: Settings[K]) => void){
			watch(() => settings.values[name], callback, {deep: true, flush: 'sync'});
		},
		showBoardMode(mode: '2d' | '3d'){
			drawer.boardMode = mode;
		},
		showCustomPiecesFile(color: Color, name: string | null){
			drawer.customPiecesFiles[color] = name;
		},
		showCustomOverlay(shown: boolean){
			drawer.customOverlay = shown;
		}
	};
}
