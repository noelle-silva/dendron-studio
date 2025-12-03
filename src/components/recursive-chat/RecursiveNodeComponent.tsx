import { memo, useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Handle, Position } from 'reactflow';
import { Box, Paper, Typography, Avatar, IconButton, Chip } from '@mui/material';
import { Person as PersonIcon, SmartToy as BotIcon, ExpandMore, ExpandLess } from '@mui/icons-material';
import { invoke } from '@tauri-apps/api/core';
import { convertFileSrc } from '@tauri-apps/api/core';
import type { RecursiveNode } from '@/store/recursiveChatSlice';
import { updateNodeSize, updateNodeExpanded } from '@/store/recursiveChatSlice';
import { MessageContent } from '@/components/chat/MessageContent';
import * as imageClient from '@/ui_system/modules/persistence_client/imageClient';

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
  const contentRef = useRef<HTMLDivElement>(null);

  // 是否需要显示展开/收起按钮
  const [needsToggle, setNeedsToggle] = useState(false);

  // AI 角色信息
  const [aiRole, setAiRole] = useState<{
    name: string;
    avatar_url: string | null;
  } | null>(null);

  // 加载 AI 角色信息
  useEffect(() => {
    if (!isUser && node.ai_role_id) {
      invoke<any>('get_ai_role', { id: node.ai_role_id })
        .then(async (role) => {
          let avatarUrl: string | null = null;
          if (role.avatar_path) {
            try {
              const fullPath = await imageClient.getImagePath(role.avatar_path);
              avatarUrl = convertFileSrc(fullPath);
            } catch (err) {
              console.error('Failed to load avatar:', err);
            }
          }
          setAiRole({
            name: role.name,
            avatar_url: avatarUrl,
          });
        })
        .catch(err => {
          console.error('Failed to load AI role:', err);
        });
    }
  }, [isUser, node.ai_role_id]);

  // 检测内容是否需要展开/收起按钮
  useEffect(() => {
    if (contentRef.current) {
      const { scrollHeight } = contentRef.current;
      // 内容高度超过120px时显示按钮
      setNeedsToggle(scrollHeight > 120);
    }
  }, [node.content]);

  // 测量并上报节点尺寸(添加节流,避免频繁更新)
  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    const measureNode = () => {
      if (nodeRef.current) {
        const { offsetWidth, offsetHeight } = nodeRef.current;

        // 节流:延迟100ms上报,如果期间有新的变化则取消之前的上报
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          dispatch(updateNodeSize({
            id: node.id,
            width: offsetWidth,
            height: offsetHeight,
          }));
        }, 100);
      }
    };

    // 初始测量(立即执行)
    if (nodeRef.current) {
      const { offsetWidth, offsetHeight } = nodeRef.current;
      dispatch(updateNodeSize({
        id: node.id,
        width: offsetWidth,
        height: offsetHeight,
      }));
    }

    // 使用 ResizeObserver 监听尺寸变化
    const resizeObserver = new ResizeObserver(() => {
      measureNode();
    });

    if (nodeRef.current) {
      resizeObserver.observe(nodeRef.current);
    }

    return () => {
      clearTimeout(timeoutId);
      resizeObserver.disconnect();
    };
  }, [node.id, node.expanded, dispatch]); // 移除 node.content 依赖,减少触发

  // 在原生DOM层面处理Ctrl+滚轮事件
  useEffect(() => {
    const nodeElement = nodeRef.current;
    if (!nodeElement) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey && contentRef.current) {
        // 只有按下Ctrl时才拦截
        e.stopPropagation(); // 阻止事件冒泡到React Flow
        e.preventDefault(); // 阻止默认的缩放行为

        // 滚动内容区域
        contentRef.current.scrollTop += e.deltaY;
      }
      // 没有按Ctrl时，不做任何处理，让事件正常传播给React Flow进行缩放
    };

    // 使用捕获阶段,优先级高于React Flow
    nodeElement.addEventListener('wheel', handleWheel, { passive: false, capture: true });

    return () => {
      nodeElement.removeEventListener('wheel', handleWheel, { capture: true });
    };
  }, []);

  // 处理展开/收起
  const handleToggleExpanded = async (e: React.MouseEvent) => {
    e.stopPropagation(); // 阻止触发节点选中

    const newExpanded = !node.expanded;

    // 更新 Redux
    dispatch(updateNodeExpanded({
      id: node.id,
      expanded: newExpanded
    }));

    // 更新数据库
    try {
      await invoke('update_recursive_node_expanded', {
        nodeId: node.id,
        expanded: newExpanded
      });
    } catch (error) {
      console.error('Failed to update node expanded state:', error);
    }
  };

  return (
    <Paper
      ref={nodeRef}
      sx={{
        width: isUser ? 400 : 600,  // AI节点更宽(600px),用户节点400px
        minHeight: 120,
        p: 2,
        cursor: 'pointer',
        border: 2,
        borderColor: isSelected ? 'success.main' : 'divider',
        boxShadow: isSelected ? '0 0 20px rgba(76, 175, 80, 0.6)' : undefined,
        position: 'relative',
        '&:hover': {
          borderColor: 'primary.light',
          boxShadow: 3,
        },
      }}
      onClick={onSelect}
      elevation={isSelected ? 8 : 2}
    >
      <Handle type="target" position={Position.Left} />

      {/* 头部：角色标识 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        {/* 头像 */}
        <Avatar
          src={!isUser && aiRole?.avatar_url ? aiRole.avatar_url : undefined}
          sx={{
            width: 40,
            height: 40,
            bgcolor: isUser ? 'grey.500' : 'primary.main',
          }}
        >
          {isUser ? <PersonIcon sx={{ fontSize: 24 }} /> : <BotIcon sx={{ fontSize: 24 }} />}
        </Avatar>

        {/* 角色信息 */}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {/* 角色名称 */}
          <Typography variant="body2" fontWeight="bold" color="text.primary" noWrap>
            {isUser ? 'USER' : (aiRole?.name || 'AI')}
          </Typography>

          {/* 模型信息（仅 AI 节点） */}
          {!isUser && (node.temp_model || node.model) && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.3 }}>
              <Typography variant="caption" color="text.secondary" noWrap sx={{ maxWidth: 200 }}>
                {node.temp_model || node.model}
              </Typography>
              {node.temp_model && (
                <Chip
                  label="临时"
                  size="small"
                  color="warning"
                  sx={{
                    height: 16,
                    fontSize: '0.65rem',
                    '& .MuiChip-label': { px: 0.75, py: 0 }
                  }}
                />
              )}
            </Box>
          )}
        </Box>
      </Box>

      {/* 内容区域 */}
      <Box
        ref={contentRef}
        className="node-content-scrollable"
        data-node-id={node.id}
        sx={{
          position: 'relative',
          maxHeight: node.expanded ? '600px' : '120px',
          overflow: node.expanded ? 'auto' : 'hidden',
          pr: needsToggle ? 3 : 0, // 为按钮留出空间
          // 收起状态的渐变遮罩
          ...(!node.expanded && needsToggle && {
            '&::after': {
              content: '""',
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: '40px',
              background: 'linear-gradient(to bottom, transparent, rgba(255, 255, 255, 0.95))',
              pointerEvents: 'none',
            }
          })
        }}
      >
        <MessageContent
          content={node.content}
          role={node.role === 'user' ? 'user' : 'assistant'}
          fontSize={14}
        />
      </Box>

      {/* 展开/收起按钮 */}
      {needsToggle && (
        <IconButton
          size="small"
          onClick={handleToggleExpanded}
          sx={{
            position: 'absolute',
            top: 8,
            right: 8,
            bgcolor: 'background.paper',
            boxShadow: 1,
            '&:hover': {
              bgcolor: 'action.hover',
              boxShadow: 2,
            },
            zIndex: 1,
          }}
        >
          {node.expanded ? <ExpandLess fontSize="small" /> : <ExpandMore fontSize="small" />}
        </IconButton>
      )}

      <Handle type="source" position={Position.Right} />
    </Paper>
  );
});

RecursiveNodeComponent.displayName = 'RecursiveNodeComponent';
