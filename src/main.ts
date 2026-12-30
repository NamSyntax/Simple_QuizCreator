import { mount } from 'svelte';
import '@fontsource-variable/plus-jakarta-sans';
import './styles.css';
import App from './App.svelte';

mount(App, { target: document.getElementById('app')! });
