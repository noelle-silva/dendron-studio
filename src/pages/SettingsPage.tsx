import { Box, Typography, Paper, Switch, Slider } from '@mui/material';
import { useTheme } from '@/ui_system/modules/theme_module';
import { useLocalStorage } from '@/ui_system/hooks';

export function SettingsPage() {
  const { mode, toggleTheme } = useTheme();
  const [fontSize, setFontSize] = useLocalStorage<number>('chatFontSize', 16);

  return (
    <Box sx={{ p: 3 }}>
      <Paper
        sx={{
          p: 4,
          maxWidth: 800,
          mx: 'auto',
          borderRadius: 1.5,
          boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          border: '1px solid rgba(255,255,255,0.5)',
          transition: 'all 0.3s',
          '&:hover': {
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            transform: 'translateY(-2px)',
          },
          opacity: 0,
          animation: 'fadeInUp 0.5s cubic-bezier(0.215, 0.61, 0.355, 1) forwards',
          animationDelay: '0.1s',
          '@keyframes fadeInUp': {
            from: { opacity: 0, transform: 'translateY(20px)' },
            to: { opacity: 1, transform: 'translateY(0)' },
          },
        }}
      >
        <Typography variant="h4" gutterBottom>
          设置
        </Typography>

        <Box sx={{ mt: 3 }}>
          <Typography variant="h6" gutterBottom>
            主题设置
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body1">
              {mode === 'dark' ? '暗色模式' : '亮色模式'}
            </Typography>
            <Switch
              checked={mode === 'dark'}
              onChange={toggleTheme}
            />
          </Box>
        </Box>

        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            聊天界面设置
          </Typography>
          <Box sx={{ mt: 2 }}>
            <Typography variant="body1" gutterBottom>
              字体大小: {fontSize}px
            </Typography>
            <Slider
              value={fontSize}
              onChange={(_e, value) => setFontSize(value as number)}
              min={12}
              max={24}
              step={1}
              marks={[
                { value: 12, label: '12' },
                { value: 16, label: '16' },
                { value: 20, label: '20' },
                { value: 24, label: '24' },
              ]}
              sx={{ maxWidth: 400 }}
            />
          </Box>
        </Box>

        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            其他设置
          </Typography>
          <Typography variant="body2" color="text.secondary">
            更多设置选项将在此处显示...
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}
