import { Box, Typography, Paper } from '@mui/material';

export function HomePage() {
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
        <Typography variant="h3" gutterBottom>
          欢迎使用 Dendron Studio
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          这是一个基于 Dendron 理念的笔记与知识管理工作室，基于 React + TypeScript + MUI 构建。
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          Dendron Studio 提供了强大的笔记组织能力和 AI 集成功能，
          帮助你构建个人知识体系，提升思考和创作效率。
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 3 }}>
          从左侧导航栏可以访问不同的页面。
        </Typography>
      </Paper>
    </Box>
  );
}
