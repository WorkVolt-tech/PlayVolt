// Step 94: lint for correctness, not style. The codebase is written densely on purpose, so formatting rules are off;
// Prettier is not used (it would rewrite almost every line). See docs/DECISIONS.md.
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
export default tseslint.config(
 {ignores:['dist/**','node_modules/**','authority-build/**','public/**','coverage/**']},
 js.configs.recommended,
 ...tseslint.configs.recommended,
 {files:['**/*.{ts,tsx,js,mjs}'],languageOptions:{globals:{...globals.browser,...globals.node}},rules:{
  'no-empty':['error',{allowEmptyCatch:true}],
  '@typescript-eslint/no-explicit-any':'warn', // type style, not a bug; tests and fixtures use it for replay JSON
  '@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_',varsIgnorePattern:'^_',caughtErrors:'none'}],
 }},
 {files:['src/**/*.tsx','src/**/*.ts'],plugins:{'react-hooks':reactHooks},rules:{'react-hooks/rules-of-hooks':'error','react-hooks/exhaustive-deps':'warn'}},
);
