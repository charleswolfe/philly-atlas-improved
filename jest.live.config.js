// Live checks against the City's data services (`npm run test:live`). Needs the network.
const base = require('./package.json').jest;

module.exports = {
  ...base,
  testEnvironment: '<rootDir>/scripts/jest/live-environment.js',
  setupFilesAfterEnv: ['<rootDir>/scripts/jest/live-setup.js'],
  testMatch: ['<rootDir>/src/**/*.live.test.ts'],
  testPathIgnorePatterns: ['/node_modules/', '/android/', '/ios/'],
};
