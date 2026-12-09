import {createApp}from 'vue';
import {createPinia}from 'pinia';
import App from './App.vue';
import {makeRouter}from './router/index.ts';

createApp(App).use(createPinia()).use(makeRouter()).mount('#app');
