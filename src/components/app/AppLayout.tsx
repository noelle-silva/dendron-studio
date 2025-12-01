import { MainLayout } from '@/ui_system/modules/layout_module';
import { AppTopBar } from './AppTopBar';
import { AppSidebar } from './AppSidebar';

interface AppLayoutProps {
  children: React.ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <MainLayout
      appBar={<AppTopBar />}
      sidebar={<AppSidebar />}
    >
      {children}
    </MainLayout>
  );
}
