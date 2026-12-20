// ESLint 8 (eslintrc). Rules: eslint-config-love, the successor of
// eslint-config-standard-with-typescript. Its last ESLint 8 release (84.x)
// ships a flat config, so its rules and plugins are used here directly;
// moving to ESLint 9 and flat config is a separate change (#1205).
const love = require('eslint-config-love')
const prettier = require('eslint-config-prettier')

module.exports = {
  root: true,
  env: {
    browser: true,
    es2021: true
  },
  extends: ['plugin:react/recommended'],
  plugins: ['react'],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module'
  },
  settings: {
    react: {
      version: 'detect'
    }
  },
  overrides: [
    {
      files: ['*.ts', '*.tsx'],
      parser: '@typescript-eslint/parser',
      parserOptions: {
        project: ['./tsconfig.json']
      },
      plugins: Object.keys(love.plugins),
      rules: {
        ...love.rules,
        ...prettier.rules,
        // Kept from the previous config
        '@typescript-eslint/restrict-template-expressions': 'off',
        '@typescript-eslint/strict-boolean-expressions': 'off',
        // As before typescript-eslint 8, which added ternary and primitive
        // checks: `||` on a string or number also skips '' and 0, so
        // swapping it for `??` would change behaviour
        '@typescript-eslint/prefer-nullish-coalescing': [
          'error',
          {
            ignoreConditionalTests: false,
            ignoreMixedLogicalExpressions: false,
            ignorePrimitives: true,
            ignoreTernaryTests: true
          }
        ],
        // RCO passes caught errors on unchanged
        '@typescript-eslint/prefer-promise-reject-errors': [
          'error',
          { allowThrowingAny: true, allowThrowingUnknown: true }
        ],
        // New in eslint-config-love, not in standard-with-typescript. Off
        // because each reports hundreds of lines of working code:
        // - react-admin's hooks and records are typed `any`, so every use
        //   of them is "unsafe" or "explicit any" (revisit after #1200)
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-unsafe-argument': 'off',
        '@typescript-eslint/no-unsafe-assignment': 'off',
        '@typescript-eslint/no-unsafe-call': 'off',
        '@typescript-eslint/no-unsafe-member-access': 'off',
        '@typescript-eslint/no-unsafe-return': 'off',
        // - layout sizes, limits and ids in UI code
        '@typescript-eslint/no-magic-numbers': 'off',
        // - flags checks on values typed as always present that react-admin
        //   leaves undefined while loading; removing them would break pages
        '@typescript-eslint/no-unnecessary-condition': 'off',
        // - asks for `x!`, which no-non-null-assertion (kept) forbids
        '@typescript-eslint/non-nullable-type-assertion-style': 'off',
        // - reports react-admin 4 deprecations; #1200 removes them and turns
        //   this back on
        '@typescript-eslint/no-deprecated': 'off',
        // - style only
        '@typescript-eslint/init-declarations': 'off',
        '@typescript-eslint/max-params': 'off',
        '@typescript-eslint/no-unnecessary-type-parameters': 'off',
        'react/react-in-jsx-scope': 'off',
        quotes: ['error', 'single'],
        'comma-dangle': ['error', 'never'],
        semi: ['error', 'never']
      }
    }
  ]
}
