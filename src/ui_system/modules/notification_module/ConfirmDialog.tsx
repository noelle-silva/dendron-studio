import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from '@mui/material';
import { ConfirmOptions } from './types';

interface ConfirmDialogProps {
  open: boolean;
  options: ConfirmOptions;
  onClose: (result: boolean) => void;
}

export default function ConfirmDialog({ open, options, onClose }: ConfirmDialogProps) {
  const {
    title = '确认',
    message,
    confirmText = '确定',
    cancelText = '取消',
  } = options;

  return (
    <Dialog
      open={open}
      onClose={() => onClose(false)}
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-description"
    >
      <DialogTitle id="confirm-dialog-title">{title}</DialogTitle>
      <DialogContent>
        <DialogContentText id="confirm-dialog-description">
          {message}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => onClose(false)} color="inherit">
          {cancelText}
        </Button>
        <Button onClick={() => onClose(true)} color="primary" autoFocus>
          {confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
