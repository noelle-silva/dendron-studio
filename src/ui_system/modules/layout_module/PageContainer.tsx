import { Box, Typography } from '@mui/material';
import type { PageContainerProps } from './types';

export function PageContainer({ children, title }: PageContainerProps) {
  return (
    <Box sx={{ p: 3 }}>
      {title && (
        <Typography variant="h4" component="h1" sx={{ mb: 3 }}>
          {title}
        </Typography>
      )}
      {children}
    </Box>
  );
}
