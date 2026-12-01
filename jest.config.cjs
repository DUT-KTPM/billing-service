const project = (name) => ({
  displayName: name,
  rootDir: '.',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/' + name + '/**/*.spec.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.json' }] },
  clearMocks: true,
});
module.exports = {
  projects: ['unit', 'integration', 'e2e', 'database'].map(project),
};
