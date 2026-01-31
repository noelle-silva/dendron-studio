import { registerRoutes } from '@/ui_system/modules/router_module';
import { HomePage } from '@/pages/HomePage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ProvidersPage } from '@/pages/ProvidersPage';
import { RolesPage } from '@/pages/RolesPage';
import { SimpleChatPage } from '@/pages/SimpleChatPage';
import { RecursiveChatPage } from '@/pages/RecursiveChatPage';
import { AIToolPage } from '@/pages/AIToolPage';
import { TemplateManagePage } from '@/pages/TemplateManagePage';
import { ToolPagesManagePage } from '@/pages/ToolPagesManagePage';
import { ArticlePage } from '@/pages/ArticlePage';
import { QuestionBankListPage } from '@/pages/QuestionBankListPage';
import { QuestionBankDetailPage } from '@/pages/QuestionBankDetailPage';
import { QuestionPage } from '@/pages/QuestionPage';

export function registerAppRoutes(): void {
  registerRoutes([
    { path: '/', component: HomePage, title: '主页' },
    { path: '/simple-chat', component: SimpleChatPage, title: 'AI 聊天' },
    { path: '/recursive-chat', component: RecursiveChatPage, title: '递归聊天' },
    { path: '/providers', component: ProvidersPage, title: 'AI 供应商' },
    { path: '/roles', component: RolesPage, title: 'AI 角色' },
    { path: '/templates', component: TemplateManagePage, title: '模板管理' },
    { path: '/tool-pages', component: ToolPagesManagePage, title: '工具页面管理' },
    { path: '/tool/:toolPageId', component: AIToolPage, title: 'AI 工具' },
    { path: '/settings', component: SettingsPage, title: '设置' },
    { path: '/articles', component: ArticlePage, title: '文章批注' },
    { path: '/question-banks', component: QuestionBankListPage, title: '题库管理' },
    { path: '/question-banks/:bankId', component: QuestionBankDetailPage, title: '题库详情' },
    { path: '/questions/:questionId', component: QuestionPage, title: '题目学习' },
  ]);
}

