import { AppBar as MuiAppBar, Toolbar, Typography, IconButton, Box } from '@mui/material';
import { Brightness4, Brightness7, Minimize, CropSquare, Close } from '@mui/icons-material';
import { useTheme } from '@/ui_system/modules/theme_module';
import { getCurrentWindow } from '@/ui_system/services/tauri';

export function AppTopBar() {
  const { mode, toggleTheme } = useTheme();
  const appWindow = getCurrentWindow();

  const handleMinimize = async () => {
    await appWindow.minimize();
  };

  const handleMaximize = async () => {
    await appWindow.toggleMaximize();
  };

  const handleClose = async () => {
    await appWindow.close();
  };

  return (
    <MuiAppBar
      position="static"
      elevation={0}
      sx={{
        bgcolor: 'rgba(255, 255, 255, 0.8)',
        backdropFilter: 'blur(10px)',
        boxShadow: 'none',
        color: 'text.primary',
        animation: 'slideInDown 0.6s cubic-bezier(0.215, 0.61, 0.355, 1) forwards',
        '@keyframes slideInDown': {
          from: { opacity: 0, transform: 'translateY(-20px)' },
          to: { opacity: 1, transform: 'translateY(0)' },
        },
      }}
    >
      <Toolbar
        sx={{ height: 70, px: 5 }}
        data-tauri-drag-region
      >
        <Typography
          variant="h6"
          component="div"
          sx={{ flexGrow: 1 }}
          data-tauri-drag-region
        >
          Dendron Studio
        </Typography>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton
            size="small"
            onClick={toggleTheme}
            title={mode === 'dark' ? '切换到亮色模式' : '切换到暗色模式'}
            sx={{
              color: 'text.secondary',
              '&:hover': {
                bgcolor: 'rgba(0, 0, 0, 0.05)',
                color: 'primary.main',
              },
            }}
          >
            {mode === 'dark' ? <Brightness7 /> : <Brightness4 />}
          </IconButton>
          <IconButton
            size="small"
            onClick={handleMinimize}
            title="最小化"
            sx={{
              color: 'text.secondary',
              '&:hover': {
                bgcolor: 'rgba(0, 0, 0, 0.05)',
              },
            }}
          >
            <Minimize fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            onClick={handleMaximize}
            title="最大化"
            sx={{
              color: 'text.secondary',
              '&:hover': {
                bgcolor: 'rgba(0, 0, 0, 0.05)',
              },
            }}
          >
            <CropSquare fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            onClick={handleClose}
            title="关闭"
            sx={{
              color: 'text.secondary',
              '&:hover': {
                bgcolor: 'error.main',
                color: 'white',
              },
            }}
          >
            <Close fontSize="small" />
          </IconButton>
        </Box>
      </Toolbar>
    </MuiAppBar>
  );
}
