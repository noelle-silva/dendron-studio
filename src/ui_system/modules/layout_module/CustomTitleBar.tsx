import React from 'react';
import { getCurrentWindow } from '@/ui_system/services/tauri';
import './CustomTitleBar.css';

const CustomTitleBar: React.FC = () => {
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
    <div className="custom-titlebar" data-tauri-drag-region>
      <div className="titlebar-title" data-tauri-drag-region>
        Atomic Coding Standard
      </div>
      <div className="titlebar-controls">
        <button
          className="titlebar-button minimize"
          onClick={handleMinimize}
          aria-label="Minimize"
        >
          <svg width="12" height="12" viewBox="0 0 12 12">
            <rect y="5" width="12" height="1" />
          </svg>
        </button>
        <button
          className="titlebar-button maximize"
          onClick={handleMaximize}
          aria-label="Maximize"
        >
          <svg width="12" height="12" viewBox="0 0 12 12">
            <rect width="10" height="10" x="1" y="1" fill="none" stroke="currentColor" />
          </svg>
        </button>
        <button
          className="titlebar-button close"
          onClick={handleClose}
          aria-label="Close"
        >
          <svg width="12" height="12" viewBox="0 0 12 12">
            <path d="M1,1 L11,11 M11,1 L1,11" stroke="currentColor" strokeWidth="1" />
          </svg>
        </button>
      </div>
    </div>
  );
};

export default CustomTitleBar;
