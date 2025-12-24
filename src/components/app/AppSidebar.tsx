import { Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Divider, Typography, Box } from '@mui/material';
import { Home, Settings, CloudQueue, Person, Chat, AccountTree, Build, TextSnippet, Dashboard, Description, Quiz } from '@mui/icons-material';
import { useState, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { navigateTo, getCurrentRoute } from '@/ui_system/modules/router_module';
import { toolPageClient } from '@/ui_system/modules/persistence_client';
import type { ToolPage } from '@/ui_system/modules/persistence_client';
import type { RootState } from '@/ui_system/modules/store_module/store';

const DRAWER_WIDTH = 260;

interface MenuItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const menuItems: MenuItem[] = [
  { path: '/', label: '主页', icon: <Home /> },
  { path: '/simple-chat', label: 'AI 聊天', icon: <Chat /> },
  { path: '/recursive-chat', label: '递归聊天', icon: <AccountTree /> },
  { path: '/providers', label: 'AI 供应商', icon: <CloudQueue /> },
  { path: '/roles', label: 'AI 角色', icon: <Person /> },
  { path: '/articles', label: '文章批注', icon: <Description /> },
  { path: '/question-banks', label: '题库管理', icon: <Quiz /> },
  { path: '/settings', label: '设置', icon: <Settings /> },
];

const manageItems: MenuItem[] = [
  { path: '/templates', label: '模板管理', icon: <TextSnippet /> },
  { path: '/tool-pages', label: '工具页面管理', icon: <Dashboard /> },
];

export function AppSidebar() {
  const [currentPath, setCurrentPath] = useState('/');
  const [toolPages, setToolPages] = useState<ToolPage[]>([]);
  const lastQuestionBankPath = useSelector(
    (state: RootState) => state.questionBank.lastVisitedPath
  );

  useEffect(() => {
    try {
      const route = getCurrentRoute();
      setCurrentPath(route.path);
    } catch {
      // Router not initialized yet
    }
    loadToolPages();
  }, []);

  async function loadToolPages() {
    try {
      const pages = await toolPageClient.getToolPages();
      setToolPages(pages);
    } catch (error) {
      console.error('Failed to load tool pages:', error);
    }
  }

  const handleNavigation = (path: string) => {
    // 如果点击题库管理且有记忆的路径,导航到记忆的路径
    let targetPath = path;
    if (path === '/question-banks' && lastQuestionBankPath) {
      targetPath = lastQuestionBankPath;
    }

    setCurrentPath(targetPath);
    navigateTo(targetPath);
    // 如果从工具页面管理页面离开，刷新工具页面列表
    if (currentPath === '/tool-pages') {
      loadToolPages();
    }
  };

  return (
    <Drawer
      variant="permanent"
      sx={{
        width: DRAWER_WIDTH,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width: DRAWER_WIDTH,
          boxSizing: 'border-box',
          position: 'relative',
          borderRight: '1px solid',
          borderColor: 'divider',
          boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          animation: 'slideInLeft 0.6s cubic-bezier(0.215, 0.61, 0.355, 1) forwards',
          '@keyframes slideInLeft': {
            from: { opacity: 0, transform: 'translateX(-20px)' },
            to: { opacity: 1, transform: 'translateX(0)' },
          },
        },
      }}
    >
      <List sx={{ px: 2, pt: 3 }}>
        {menuItems.map((item) => (
          <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton
              selected={currentPath === item.path}
              onClick={() => handleNavigation(item.path)}
              sx={{
                borderRadius: 1,
                position: 'relative',
                transition: 'all 0.3s',
                color: 'text.secondary',
                fontWeight: 500,
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                  color: 'primary.main',
                },
                '&.Mui-selected': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                  color: 'primary.main',
                  fontWeight: 600,
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    height: 20,
                    width: 3,
                    bgcolor: 'primary.main',
                    borderRadius: '0 2px 2px 0',
                  },
                  '&:hover': {
                    bgcolor: 'rgba(0, 0, 0, 0.04)',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit', opacity: 0.8 }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          </ListItem>
        ))}

        {/* AI工具分组 */}
        {toolPages.length > 0 && (
          <>
            <Divider sx={{ my: 2 }} />
            <Box sx={{ px: 2, mb: 1 }}>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                AI 工具
              </Typography>
            </Box>
            {toolPages.map((page) => (
              <ListItem key={page.id} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  selected={currentPath === `/tool/${page.id}`}
                  onClick={() => handleNavigation(`/tool/${page.id}`)}
                  sx={{
                    borderRadius: 1,
                    position: 'relative',
                    transition: 'all 0.3s',
                    color: 'text.secondary',
                    fontWeight: 500,
                    '&:hover': {
                      bgcolor: 'rgba(0, 0, 0, 0.04)',
                      color: 'primary.main',
                    },
                    '&.Mui-selected': {
                      bgcolor: 'rgba(0, 0, 0, 0.04)',
                      color: 'primary.main',
                      fontWeight: 600,
                      '&::before': {
                        content: '""',
                        position: 'absolute',
                        left: 0,
                        top: '50%',
                        transform: 'translateY(-50%)',
                        height: 20,
                        width: 3,
                        bgcolor: 'primary.main',
                        borderRadius: '0 2px 2px 0',
                      },
                      '&:hover': {
                        bgcolor: 'rgba(0, 0, 0, 0.04)',
                      },
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40, color: 'inherit', opacity: 0.8 }}>
                    <Build />
                  </ListItemIcon>
                  <ListItemText primary={page.name} />
                </ListItemButton>
              </ListItem>
            ))}
          </>
        )}

        {/* 管理分组 */}
        <Divider sx={{ my: 2 }} />
        <Box sx={{ px: 2, mb: 1 }}>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            管理
          </Typography>
        </Box>
        {manageItems.map((item) => (
          <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
            <ListItemButton
              selected={currentPath === item.path}
              onClick={() => handleNavigation(item.path)}
              sx={{
                borderRadius: 1,
                position: 'relative',
                transition: 'all 0.3s',
                color: 'text.secondary',
                fontWeight: 500,
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                  color: 'primary.main',
                },
                '&.Mui-selected': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                  color: 'primary.main',
                  fontWeight: 600,
                  '&::before': {
                    content: '""',
                    position: 'absolute',
                    left: 0,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    height: 20,
                    width: 3,
                    bgcolor: 'primary.main',
                    borderRadius: '0 2px 2px 0',
                  },
                  '&:hover': {
                    bgcolor: 'rgba(0, 0, 0, 0.04)',
                  },
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: 'inherit', opacity: 0.8 }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText primary={item.label} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Drawer>
  );
}
