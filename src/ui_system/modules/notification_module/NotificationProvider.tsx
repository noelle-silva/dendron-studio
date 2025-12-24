import { createContext, useState, useCallback, ReactNode } from 'react';
import { Snackbar, Alert } from '@mui/material';
import {
  ToastMessage,
  ToastSeverity,
  ConfirmState,
  ConfirmOptions,
  NotificationContextValue,
} from './types';
import ConfirmDialog from './ConfirmDialog';

export const NotificationContext = createContext<NotificationContextValue | null>(null);

interface NotificationProviderProps {
  children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState>({
    open: false,
    options: { message: '' },
    resolve: () => {},
  });

  const showToast = useCallback(
    (message: string, severity: ToastSeverity, duration: number = 3000) => {
      const id = `${Date.now()}-${Math.random()}`;
      const newToast: ToastMessage = { id, message, severity, duration };
      setToasts((prev) => [...prev, newToast]);
    },
    []
  );

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const toast = {
    success: (message: string, duration?: number) => showToast(message, 'success', duration),
    error: (message: string, duration?: number) => showToast(message, 'error', duration),
    warning: (message: string, duration?: number) => showToast(message, 'warning', duration),
    info: (message: string, duration?: number) => showToast(message, 'info', duration),
  };

  const confirm = useCallback((options: string | ConfirmOptions): Promise<boolean> => {
    return new Promise((resolve) => {
      const confirmOptions = typeof options === 'string' ? { message: options } : options;
      setConfirmState({
        open: true,
        options: confirmOptions,
        resolve,
      });
    });
  }, []);

  const handleConfirmClose = useCallback(
    (result: boolean) => {
      confirmState.resolve(result);
      setConfirmState({
        open: false,
        options: { message: '' },
        resolve: () => {},
      });
    },
    [confirmState]
  );

  const value: NotificationContextValue = {
    toast,
    confirm,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {toasts.map((toastItem) => (
        <Snackbar
          key={toastItem.id}
          open={true}
          autoHideDuration={toastItem.duration}
          onClose={() => hideToast(toastItem.id)}
          anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        >
          <Alert
            onClose={() => hideToast(toastItem.id)}
            severity={toastItem.severity}
            variant="filled"
            sx={{ width: '100%' }}
          >
            {toastItem.message}
          </Alert>
        </Snackbar>
      ))}
      <ConfirmDialog
        open={confirmState.open}
        options={confirmState.options}
        onClose={handleConfirmClose}
      />
    </NotificationContext.Provider>
  );
}
