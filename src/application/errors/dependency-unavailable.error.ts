export class DependencyUnavailableError extends Error {
  constructor() {
    super('Dependency unavailable');
  }
}
