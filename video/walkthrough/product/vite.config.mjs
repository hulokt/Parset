// The website's own build settings, plus original practice questions in place of the catalog's text.
import { defineConfig } from 'vite';
import base from '../../../vite.config.js';
import synthetic from './synthetic.mjs';

export default defineConfig(env => { const config = base(env); return { ...config, plugins: [synthetic(), ...config.plugins] }; });
