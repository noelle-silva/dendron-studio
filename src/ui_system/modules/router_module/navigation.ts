import type { RouteInfo } from './types';

let navigateFunction: ((path: string) => void) | null = null;
let locationGetter: (() => RouteInfo) | null = null;

export function setNavigateFunction(fn: (path: string) => void): void {
  navigateFunction = fn;
}

export function setLocationGetter(fn: () => RouteInfo): void {
  locationGetter = fn;
}

export function navigateTo(path: string): void {
  if (!navigateFunction) {
    throw new Error('Navigate function not initialized. Ensure Router is mounted.');
  }
  navigateFunction(path);
}

export function getCurrentRoute(): RouteInfo {
  if (!locationGetter) {
    throw new Error('Location getter not initialized. Ensure Router is mounted.');
  }
  return locationGetter();
}
