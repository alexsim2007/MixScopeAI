import js from '@eslint/js'
import tseslint from 'typescript-eslint'

export default [
  { ignores: ['dist/**', 'coverage/**', 'playwright-report/**', 'test-results/**'] },
  { ...js.configs.recommended, languageOptions: { globals: { URL: 'readonly', process: 'readonly', console: 'readonly', Buffer: 'readonly' } } },
  ...tseslint.configs.recommended,
  // В контрольном скрипте пробелы отражают отступы TAP.
  { files: ['tools/tdd.mjs'], rules: { 'no-regex-spaces': 'off' } },
]
