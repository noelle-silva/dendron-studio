import { AppBar as MuiAppBar, Toolbar, Typography, Box } from '@mui/material';
import type { AppBarProps } from './types';

export function AppBar({ title, actions }: AppBarProps) {
  return (
    <MuiAppBar position="static">
      <Toolbar>
        <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
          {title}
        </Typography>
        {actions && <Box>{actions}</Box>}
      </Toolbar>
    </MuiAppBar>
  );
}
