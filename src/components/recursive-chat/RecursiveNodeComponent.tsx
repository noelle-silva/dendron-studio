import { memo, useEffect, useRef, useState, useMemo } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { Handle, Position } from 'reactflow';
import { Box, Paper, Typography, Avatar, IconButton, Chip, Menu, MenuItem, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } from '@mui/material';
import { Person as PersonIcon, SmartToy as BotIcon, ExpandMore, ExpandLess, Delete as DeleteIcon } from '@mui/icons-material';
import { invoke } from '@tauri-apps/api/core';
import { convertFileSrc } from '@tauri-apps/api/core';
import type { RecursiveNode } from '@/store/recursiveChatSlice';
import { updateNodeSize, updateNodeExpanded, deleteNodeCascade, deleteNodeKeepChildren } from '@/store/recursiveChatSlice';
import type { RootState } from '@/store/store';
import { MessageContent } from '@/components/chat/MessageContent';
import * as imageClient from '@/ui_system/modules/persistence_client/imageClient';
import { makeSelectNode, makeSelectNodeChildren } from '@/store/recursiveChatSelectors';
import { useNotification } from '@/ui_system/modules/notification_module';

interface RecursiveNodeComponentProps {
  data: {
    nodeId: string; // 只传 ID（性能优化）
    isSelected: boolean;
    onSelect: () => void;
  };
}

export const RecursiveNodeComponent = memo(({ data }: RecursiveNodeComponentProps) => {
  const { toast } = useNotification();
  const dispatch = useDispatch();
  const { nodeId, isSelected, onSelect } = data;

  // 组件内部订阅自己的节点数据（细粒度订阅）
  const selectNodeData = useMemo(() => makeSelectNode(), []);
  const { node } = useSelector(
    (state: RootState) => selectNodeData(state, nodeId),
    shallowEqual
  );

  // 订阅子节点ID列表（检测是否有子节点）
  const selectChildren = useMemo(() => makeSelectNodeChildren(), []);
  const childrenIds = useSelector(
    (state: RootState) => selectChildren(state, nodeId)
  );

  // 测量节点尺寸的 ref
  const nodeRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // 是否需要显示展开/收起按钮
  const [needsToggle, setNeedsToggle] = useState(false);

  // 右键菜单状态
  const [contextMenu, setContextMenu] = useState<{
    mouseX: number;
    mouseY: number;
  } | null>(null);

  // 删除模式选择对话框状态
  const [deleteModeDialogOpen, setDeleteModeDialogOpen] = useState(false);

  // AI 角色信息
  const [aiRole, setAiRole] = useState<{
    name: string;
    avatar_url: string | null;
  } | null>(null);

  const isUser = node?.role === 'user';

  // 加载 AI 角色信息
  useEffect(() => {
    if (!node || isUser || !node.ai_role_id) return;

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
  }, [node, isUser]);

  // 检测内容是否需要展开/收起按钮
  useEffect(() => {
    if (!node) return;

    if (contentRef.current) {
      const { scrollHeight } = contentRef.current;
      // 内容高度超过120px时显示按钮
      setNeedsToggle(scrollHeight > 120);
    }
  }, [node, node?.content]);

  // 测量并上报节点尺寸(增强节流机制)
  useEffect(() => {
    if (!node) return;

    let timeoutId: NodeJS.Timeout;
    let lastReportedSize = { width: 0, height: 0 };

    const measureNode = () => {
      if (nodeRef.current) {
        const { offsetWidth, offsetHeight } = nodeRef.current;

        // 只有尺寸显著变化时才上报（避免微小抖动）
        const widthDiff = Math.abs(offsetWidth - lastReportedSize.width);
        const heightDiff = Math.abs(offsetHeight - lastReportedSize.height);

        if (widthDiff < 5 && heightDiff < 5) {
          return; // 变化小于 5px，忽略
        }

        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          dispatch(updateNodeSize({
            id: node.id,
            width: offsetWidth,
            height: offsetHeight,
          }));
          lastReportedSize = { width: offsetWidth, height: offsetHeight };
        }, node.isStreaming ? 500 : 100); // 流式传输时延迟更长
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
      lastReportedSize = { width: offsetWidth, height: offsetHeight };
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
  }, [node, dispatch]);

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

  // 如果节点不存在，在所有 Hooks 执行后返回
  if (!node) return null;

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

  // 处理右键菜单
  const handleContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    // 草稿节点不显示删除菜单
    if (node.role === 'draft') return;

    setContextMenu({
      mouseX: event.clientX,
      mouseY: event.clientY,
    });
  };

  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  // 点击删除菜单项
  const handleDeleteClick = () => {
    handleCloseContextMenu();

    // 检查是否有子节点
    const hasChildren = childrenIds.length > 0;

    if (!hasChildren) {
      // 没有子节点，直接级联删除
      handleDeleteCascade();
      return;
    }

    // 有子节点，弹出选择对话框
    setDeleteModeDialogOpen(true);
  };

  // 级联删除
  const handleDeleteCascade = async () => {
    setDeleteModeDialogOpen(false);

    try {
      // 调用后端 API
      await invoke('delete_recursive_node', {
        nodeId: node.id,
      });

      // 更新前端状态
      dispatch(deleteNodeCascade(node.id));
    } catch (error) {
      console.error('Failed to delete node cascade:', error);
      toast.error('删除失败：' + error);
    }
  };

  // 保留子节点删除
  const handleDeleteKeepChildren = async () => {
    setDeleteModeDialogOpen(false);

    try {
      // 调用后端 API
      await invoke('delete_recursive_node_keep_children', {
        nodeId: node.id,
      });

      // 更新前端状态
      dispatch(deleteNodeKeepChildren(node.id));
    } catch (error) {
      console.error('Failed to delete node keep children:', error);
      toast.error('删除失败：' + error);
    }
  };

  return (
    <>
    <Paper
      ref={nodeRef}
      onContextMenu={handleContextMenu}
      sx={{
        width: 600,  // 用户节点和AI节点统一宽度600px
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
          isStreaming={node.isStreaming || false}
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

    {/* 右键菜单 */}
    <Menu
      open={contextMenu !== null}
      onClose={handleCloseContextMenu}
      anchorReference="anchorPosition"
      anchorPosition={
        contextMenu !== null
          ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
          : undefined
      }
    >
      <MenuItem onClick={handleDeleteClick}>
        <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
        删除节点
      </MenuItem>
    </Menu>

    {/* 删除模式选择对话框 */}
    <Dialog
      open={deleteModeDialogOpen}
      onClose={() => setDeleteModeDialogOpen(false)}
    >
      <DialogTitle>选择删除方式</DialogTitle>
      <DialogContent>
        <DialogContentText>
          请选择如何删除节点 "{node.content.substring(0, 30)}{node.content.length > 30 ? '...' : ''}"
        </DialogContentText>

        <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Button
            variant="outlined"
            startIcon={<DeleteIcon />}
            onClick={handleDeleteCascade}
            fullWidth
          >
            删除节点及所有子节点
          </Button>

          <Button
            variant="outlined"
            startIcon={<DeleteIcon />}
            onClick={handleDeleteKeepChildren}
            fullWidth
          >
            仅删除当前节点（保留子节点）
          </Button>
        </Box>

        <DialogContentText sx={{ mt: 2, fontSize: '0.85rem', color: 'text.secondary' }}>
          提示：<br />
          • 级联删除会删除当前节点及其所有后代节点<br />
          • 保留子节点会将子节点连接到当前节点的父节点
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setDeleteModeDialogOpen(false)}>
          取消
        </Button>
      </DialogActions>
    </Dialog>
    </>
  );
}, (prevProps, nextProps) => {
  // 自定义比较函数：仅 nodeId 和 isSelected 变化时重新渲染
  return (
    prevProps.data.nodeId === nextProps.data.nodeId &&
    prevProps.data.isSelected === nextProps.data.isSelected
  );
});

RecursiveNodeComponent.displayName = 'RecursiveNodeComponent';
