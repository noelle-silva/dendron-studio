import { ComponentType, LazyExoticComponent } from 'react';

export interface RouteConfig {
  path: string;
  component: ComponentType<any> | LazyExoticComponent<ComponentType<any>>;
  title?: string;
  children?: RouteConfig[];
}

export interface RouteInfo {
  path: string;
  params: Record<string, string>;
  search: string;
  hash: string;
}
