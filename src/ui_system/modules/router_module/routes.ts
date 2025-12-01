import type { RouteConfig } from './types';

let routeRegistry: RouteConfig[] = [];

export function registerRoute(route: RouteConfig): void {
  routeRegistry.push(route);
}

export function registerRoutes(routes: RouteConfig[]): void {
  routeRegistry = [...routeRegistry, ...routes];
}

export function getRoutes(): RouteConfig[] {
  return routeRegistry;
}

export function clearRoutes(): void {
  routeRegistry = [];
}
