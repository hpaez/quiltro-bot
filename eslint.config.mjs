import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import jsdoc from 'eslint-plugin-jsdoc';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', '**/*.js'] },
  js.configs.recommended,
  tseslint.configs.recommendedTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  prettier,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      camelcase: [
        'error',
        { properties: 'always', ignoreDestructuring: false, ignoreImports: false },
      ],
      'vars-on-top': 'error',
      'no-console': 'warn',
      'no-await-in-loop': 'error',
      curly: ['error', 'all'],
    },
  },
  {
    files: ['service/**/*.ts'],
    plugins: { jsdoc },
    rules: {
      'jsdoc/require-jsdoc': [
        'error',
        {
          require: { FunctionDeclaration: true },
          contexts: [
            'TSInterfaceDeclaration',
            'TSTypeAliasDeclaration',
            'TSEnumDeclaration',
            'TSPropertySignature:not(TSTypeParameterInstantiation TSPropertySignature)',
            'TSMethodSignature',
          ],
        },
      ],
    },
  },
  {
    files: ['tests/**/*.ts'],
    rules: { camelcase: 'off' },
  },
);
