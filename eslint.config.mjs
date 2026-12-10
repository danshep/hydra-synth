// @ts-check

import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default defineConfig({
  languageOptions: {
    globals: {
      ...globals.browser,
      ...globals.node,
    },
  },
  files: ['src/**/*.{js,ts}'],
  extends: [js.configs.recommended, tseslint.configs.recommended],
})