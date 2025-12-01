import { ReactNode } from 'react';

export interface MainLayoutProps {
  appBar?: ReactNode;
  sidebar?: ReactNode;
  children: ReactNode;
}

export interface PageContainerProps {
  children: ReactNode;
  title?: string;
}

export interface AppBarProps {
  title?: string;
  actions?: ReactNode;
}

export interface MenuItem {
  label: string;
  path: string;
  icon?: ReactNode;
}

export interface SidebarProps {
  items: MenuItem[];
  collapsed?: boolean;
}
