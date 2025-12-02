import { Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText } from '@mui/material';
import { Home, Settings, CloudQueue, Person, Chat, AccountTree } from '@mui/icons-material';
import { useState, useEffect } from 'react';
import { navigateTo, getCurrentRoute } from '@/ui_system/modules/router_module';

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
  { path: '/settings', label: '设置', icon: <Settings /> },
];

export function AppSidebar() {
  const [currentPath, setCurrentPath] = useState('/');

  useEffect(() => {
    try {
      const route = getCurrentRoute();
      setCurrentPath(route.path);
    } catch {
      // Router not initialized yet
    }
  }, []);

  const handleNavigation = (path: string) => {
    setCurrentPath(path);
    navigateTo(path);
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
      </List>
    </Drawer>
  );
}
