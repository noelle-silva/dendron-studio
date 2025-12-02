import { memo, useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { Handle, Position } from 'reactflow';
import { Box, Paper, Typography, Avatar } from '@mui/material';
import { Person as PersonIcon, SmartToy as BotIcon } from '@mui/icons-material';
import type { RecursiveNode } from '@/store/recursiveChatSlice';
import { updateNodeSize } from '@/store/recursiveChatSlice';

interface RecursiveNodeComponentProps {
  data: {
    node: RecursiveNode;
    isSelected: boolean;
    onSelect: () => void;
  };
}

export const RecursiveNodeComponent = memo(({ data }: RecursiveNodeComponentProps) => {
  const dispatch = useDispatch();
  const { node, isSelected, onSelect } = data;
  const isUser = node.role === 'user';

  // 测量节点尺寸的 ref
  const nodeRef = useRef<HTMLDivElement>(null);

  // 测量并上报节点尺寸
  useEffect(() => {
    const measureNode = () => {
      if (nodeRef.current) {
        const { offsetWidth, offsetHeight } = nodeRef.current;
        dispatch(updateNodeSize({
          id: node.id,
          width: offsetWidth,
          height: offsetHeight,
        }));
      }
    };

    // 初始测量
    measureNode();

    // 使用 ResizeObserver 监听尺寸变化
    const resizeObserver = new ResizeObserver(() => {
      measureNode();
    });

    if (nodeRef.current) {
      resizeObserver.observe(nodeRef.current);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [node.id, node.content, dispatch]); // content 变化时重新测量

  // 截取内容前100个字符用于预览
  const previewContent = node.content.slice(0, 100) + (node.content.length > 100 ? '...' : '');

  return (
    <Paper
      ref={nodeRef}
      sx={{
        width: 280,
        minHeight: 120,
        p: 2,
        cursor: 'pointer',
        border: 2,
        borderColor: isSelected ? 'primary.main' : 'divider',
        '&:hover': {
          borderColor: 'primary.light',
          boxShadow: 3,
        },
        transition: 'all 0.2s',
      }}
      onClick={onSelect}
      elevation={isSelected ? 8 : 2}
    >
      <Handle type="target" position={Position.Left} />

      {/* 头部：角色标识 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <Avatar
          sx={{
            width: 24,
            height: 24,
            bgcolor: isUser ? 'grey.500' : 'primary.main',
          }}
        >
          {isUser ? <PersonIcon sx={{ fontSize: 16 }} /> : <BotIcon sx={{ fontSize: 16 }} />}
        </Avatar>
        <Typography variant="caption" fontWeight="bold" color="text.secondary">
          {isUser ? 'USER' : 'AI'}
        </Typography>
      </Box>

      {/* 内容预览 */}
      <Typography
        variant="body2"
        sx={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          wordBreak: 'break-word',
        }}
      >
        {previewContent}
      </Typography>

      <Handle type="source" position={Position.Right} />
    </Paper>
  );
});

RecursiveNodeComponent.displayName = 'RecursiveNodeComponent';
