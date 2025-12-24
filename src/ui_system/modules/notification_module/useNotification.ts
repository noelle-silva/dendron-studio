import { useContext } from 'react';
import { NotificationContext } from './NotificationProvider';
import { NotificationContextValue } from './types';

export function useNotification(): NotificationContextValue {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within NotificationProvider');
  }
  return context;
}
