import { Provider } from 'react-redux';
import { Router } from '@/ui_system/modules/router_module';
import { ThemeProvider } from '@/ui_system/modules/theme_module';
import { NotificationProvider } from '@/ui_system/modules/notification_module';
import { getStore } from '@/ui_system/modules/store_module';
import { AppLayout } from '@/components/app/AppLayout';
import { bootstrapApp } from '@/app/bootstrap';

bootstrapApp();

function App() {
  const store = getStore();

  return (
    <Provider store={store}>
      <ThemeProvider>
        <NotificationProvider>
          <AppLayout>
            <Router />
          </AppLayout>
        </NotificationProvider>
      </ThemeProvider>
    </Provider>
  );
}

export default App;
