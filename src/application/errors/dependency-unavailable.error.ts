export class DependencyUnavailableError extends Error {
  constructor() {
    super('Order service is unavailable');
  }
}
