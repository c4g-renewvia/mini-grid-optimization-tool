import { defineConfig, globalIgnores } from 'eslint/config';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import js from '@eslint/js';
import { FlatCompat } from '@eslint/eslintrc';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const compat = new FlatCompat({
  baseDirectory: __dirname,
  recommendedConfig: js.configs.recommended,
  allConfig: js.configs.all,
});

export default defineConfig([
  globalIgnores([
    '**/node_modules/',
    '**/.next/',
    '.vercel/',
    'backend/',
    'electron/',
    'prisma/generated/',
    'out/',
    'dist/',
  ]),
  {
    extends: [
      ...nextCoreWebVitals,
      ...nextTypescript,
      ...compat.extends('prettier'),
    ],

    rules: {
      // The base rule misreports TS function-type parameter names
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
  {
    // Route app logging through src/lib/logger.ts
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/lib/logger.ts', '**/*.test.{ts,tsx}'],
    rules: { 'no-console': 'error' },
  },
]);
