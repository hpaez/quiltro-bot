import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '**/*.js'] },
  js.configs.recommended,
  tseslint.configs.recommended,
  prettier,
  {
    languageOptions: { globals: globals.node },
    rules: {
      camelcase: [
        'error',
        { properties: 'always', ignoreDestructuring: false, ignoreImports: false },
      ],
      'vars-on-top': 'error',
      'no-console': 'warn',
      'no-await-in-loop': 'error',
    },
  },
);
