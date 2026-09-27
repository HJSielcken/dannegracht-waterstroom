import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['build', '.svelte-kit', 'node_modules'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...svelte.configs.recommended,
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
  {
    files: ['**/*.svelte', '**/*.svelte.ts'],
    languageOptions: { parserOptions: { parser: tseslint.parser } },
    rules: {
      // Assigning a $bindable prop is how a component hands a value to its parent.
      'no-useless-assignment': 'off',
      // State is $state.raw and replaced as a whole; the Maps, Sets and Dates inside are
      // never mutated reactively, so they don't need the reactive Svelte versions.
      'svelte/prefer-svelte-reactivity': 'off',
    },
  },
);
