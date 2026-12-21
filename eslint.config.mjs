// No imports on purpose: the pre-commit hook runs ESLint from an isolated environment.
const browserGlobals = {
  window: 'readonly',
  document: 'readonly',
  location: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
  setInterval: 'readonly',
};

export default [
  {
    files: ['app/**/*.js', 'docs/**/*.js'],
    languageOptions: {
      // Older webOS TVs run old Chromium builds: keep the shipped code ES5.
      ecmaVersion: 5,
      sourceType: 'script',
      globals: { ...browserGlobals, YT: 'readonly' },
    },
    rules: {
      'no-undef': 'error',
      'no-unused-vars': ['error', { caughtErrors: 'none' }],
      'no-redeclare': 'error',
      'no-dupe-keys': 'error',
      'no-unreachable': 'error',
      'no-empty': 'error',
      'no-cond-assign': 'error',
      'no-shadow': 'error',
      eqeqeq: 'error',
      strict: ['error', 'function'],
    },
  },
];
