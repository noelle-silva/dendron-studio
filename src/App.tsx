import { Provider } from 'react-redux';
import { Router, registerRoutes } from '@/ui_system/modules/router_module';
import { ThemeProvider } from '@/ui_system/modules/theme_module';
import { getStore, registerSlice } from '@/ui_system/modules/store_module';
import { AppLayout } from '@/components/app/AppLayout';
import { HomePage } from '@/pages/HomePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ProvidersPage } from '@/pages/ProvidersPage';
import { RolesPage } from '@/pages/RolesPage';
import { SimpleChatPage } from '@/pages/SimpleChatPage';
import chatReducer from '@/store/chatSlice';

// 注册 Redux slice
registerSlice('chat', { reducer: chatReducer });

// 注册路由
registerRoutes([
  { path: '/', component: HomePage, title: '主页' },
  { path: '/simple-chat', component: SimpleChatPage, title: 'AI 聊天' },
  { path: '/providers', component: ProvidersPage, title: 'AI 供应商' },
  { path: '/roles', component: RolesPage, title: 'AI 角色' },
  { path: '/settings', component: SettingsPage, title: '设置' },
]);

function App() {
  const store = getStore();

  return (
    <Provider store={store}>
      <ThemeProvider>
        <AppLayout>
          <Router />
        </AppLayout>
      </ThemeProvider>
    </Provider>
  );
}

export default App;
