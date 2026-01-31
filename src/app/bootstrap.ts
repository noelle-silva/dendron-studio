import { registerAppRoutes } from './registerRoutes';
import { registerAppSlices } from './registerSlices';

let didBootstrap = false;

export function bootstrapApp(): void {
  if (didBootstrap) return;
  didBootstrap = true;

  registerAppSlices();
  registerAppRoutes();
}

