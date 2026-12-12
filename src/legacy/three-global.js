// three.js only ships as ES modules now, but the app scripts are classic scripts
// that expect a global THREE. Expose one, with the addons under their old names.
import *as THREE from 'three';
import {OrbitControlsR110}from '../features/board/render/controls.ts';
import {FontLoader}from 'three/addons/loaders/FontLoader.js';
import {TextGeometry}from 'three/addons/geometries/TextGeometry.js';
import {GLTFLoader}from 'three/addons/loaders/GLTFLoader.js';
import *as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {RoomEnvironment}from 'three/addons/environments/RoomEnvironment.js';

window.THREE = {...THREE, OrbitControls: OrbitControlsR110, FontLoader, TextGeometry, GLTFLoader, SkeletonUtils, RoomEnvironment};
