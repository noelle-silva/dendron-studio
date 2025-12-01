import { Box, IconButton } from '@mui/material';
import { Close } from '@mui/icons-material';
import { useEffect, useState } from 'react';
import { imageClient } from '@/ui_system/modules/persistence_client';

interface ImagePreviewProps {
  relativePath: string;
  onRemove?: () => void;
  removable?: boolean;
  maxWidth?: number;
  maxHeight?: number;
}

export function ImagePreview({ relativePath, onRemove, removable = false, maxWidth = 200, maxHeight = 200 }: ImagePreviewProps) {
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    loadImage();
  }, [relativePath]);

  async function loadImage() {
    try {
      const fullPath = await imageClient.getImagePath(relativePath);
      // 使用 convertFileSrc 将文件路径转换为可访问的 URL
      const { convertFileSrc } = await import('@tauri-apps/api/core');
      const url = convertFileSrc(fullPath);
      setImagePath(url);
    } catch (err) {
      console.error('Failed to load image:', err);
      setError(true);
    }
  }

  if (error) {
    return (
      <Box
        sx={{
          width: maxWidth,
          height: maxHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'grey.200',
          borderRadius: 1,
          color: 'text.secondary',
        }}
      >
        加载失败
      </Box>
    );
  }

  if (!imagePath) {
    return (
      <Box
        sx={{
          width: maxWidth,
          height: maxHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          bgcolor: 'grey.200',
          borderRadius: 1,
        }}
      >
        加载中...
      </Box>
    );
  }

  return (
    <Box sx={{ position: 'relative', display: 'inline-block' }}>
      <img
        src={imagePath}
        alt="preview"
        style={{
          maxWidth,
          maxHeight,
          borderRadius: 4,
          display: 'block',
        }}
      />
      {removable && onRemove && (
        <IconButton
          size="small"
          onClick={onRemove}
          sx={{
            position: 'absolute',
            top: -8,
            right: -8,
            bgcolor: 'background.paper',
            boxShadow: 1,
            '&:hover': {
              bgcolor: 'error.light',
              color: 'white',
            },
          }}
        >
          <Close fontSize="small" />
        </IconButton>
      )}
    </Box>
  );
}
