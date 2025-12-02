import { memo, useState, useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Handle, Position } from 'reactflow';
import { Box, Paper, TextField, Button, MenuItem, Select, FormControl, InputLabel, CircularProgress } from '@mui/material';
import { Send as SendIcon, Close as CloseIcon } from '@mui/icons-material';
import { invoke } from '@tauri-apps/api/core';
import type { RootState } from '@/ui_system/modules/store_module';
import type { RecursiveNode } from '@/store/recursiveChatSlice';
import { deleteNode, setSelectedNode, updateNodeSize } from '@/store/recursiveChatSlice';

interface DraftNodeComponentProps {
  data: {
    node: RecursiveNode;
    isSelected: boolean;
    onSelect: () => void;
  };
}

export const DraftNodeComponent = memo(({ data }: DraftNodeComponentProps) => {
  const dispatch = useDispatch();
  const { node } = data;
  const { currentConversationId } = useSelector((state: RootState) => state.recursiveChat);

  const [content, setContent] = useState(node.content);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [availableRoles, setAvailableRoles] = useState<any[]>([]);
  const [isSending, setIsSending] = useState(false);

  // 测量节点尺寸的 ref
  const nodeRef = useRef<HTMLDivElement>(null);

  // 加载可用角色
  useEffect(() => {
    loadRoles();
  }, []);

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
  }, [node.id, dispatch, content]); // content 变化时重新测量

  const loadRoles = async () => {
    try {
      const roles = await invoke<any[]>('get_ai_roles', { activeOnly: true });
      setAvailableRoles(roles);
      if (roles.length > 0) {
        setSelectedRoleId(roles[0].id);
      }
    } catch (error) {
      console.error('Failed to load roles:', error);
    }
  };

  const handleSend = async () => {
    if (!content.trim() || isSending) return;

    setIsSending(true);
    const userContent = content.trim();

    try {
      console.log('[DraftNode] 开始发送流程');
      let conversationId = currentConversationId;

      // 如果没有会话ID，先创建会话
      if (!conversationId) {
        console.log('[DraftNode] 没有会话ID，开始创建会话');
        conversationId = await invoke<number>('create_recursive_conversation', {
          title: userContent.slice(0, 30), // 使用消息的前30字符作为标题
        });
        console.log('[DraftNode] 会话创建成功，ID:', conversationId);

        // 重新从数据库加载会话列表
        const convs = await invoke('get_all_recursive_conversations');
        dispatch({ type: 'recursiveChat/loadConversations', payload: convs });
      } else {
        console.log('[DraftNode] 使用现有会话ID:', conversationId);
      }

      // 创建用户节点并保存到数据库
      console.log('[DraftNode] 开始创建用户节点');
      const userNodeId = crypto.randomUUID();
      console.log('[DraftNode] 用户节点ID:', userNodeId);
      console.log('[DraftNode] 用户节点的父节点ID:', node.parent_id);

      await invoke('create_recursive_node', {
        id: userNodeId,
        conversationId: conversationId,
        parentId: node.parent_id, // 使用草稿节点的父节点
        role: 'user',
        content: userContent,
      });
      console.log('[DraftNode] 用户节点创建成功');

      // 创建AI回复节点（内容暂时为占位符）
      console.log('[DraftNode] 开始创建AI节点');
      const aiNodeId = crypto.randomUUID();
      console.log('[DraftNode] AI节点ID:', aiNodeId);

      await invoke('create_recursive_node', {
        id: aiNodeId,
        conversationId: conversationId,
        parentId: userNodeId, // AI节点的父节点是用户节点
        role: 'ai',
        content: '[AI 回复占位符 - 待实现真实调用]',
      });
      console.log('[DraftNode] AI节点创建成功');

      // 重新加载节点（不切换会话，避免清空节点后不重新加载的问题）
      console.log('[DraftNode] 重新加载节点');
      const nodesList = await invoke('get_recursive_nodes', {
        conversationId: conversationId,
      });
      dispatch({ type: 'recursiveChat/loadNodes', payload: nodesList });

      // 选中新创建的AI节点
      dispatch(setSelectedNode(aiNodeId));
      console.log('[DraftNode] 发送流程完成');

    } catch (error) {
      console.error('[DraftNode] 发送失败:', error);
      alert(`发送失败: ${error}`);
    } finally {
      console.log('[DraftNode] 设置 isSending = false');
      setIsSending(false);
    }
  };

  const handleCancel = () => {
    // 删除草稿节点（仅前端状态，草稿节点从不持久化）
    dispatch(deleteNode(node.id));

    // 如果有父节点，选中父节点；否则清空选择
    if (node.parent_id) {
      dispatch(setSelectedNode(node.parent_id));
    } else {
      dispatch(setSelectedNode(null));
    }
  };

  return (
    <Paper
      ref={nodeRef}
      className="nopan nodrag"
      sx={{
        width: 320,
        p: 2,
        border: 2,
        borderColor: 'primary.main',
        borderStyle: 'dashed',
      }}
      elevation={4}
    >
      <Handle type="target" position={Position.Left} />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* 角色选择 */}
        <FormControl size="small" fullWidth>
          <InputLabel id="role-select-label">选择 AI 角色</InputLabel>
          <Select
            labelId="role-select-label"
            value={selectedRoleId || ''}
            label="选择 AI 角色"
            onChange={(e) => setSelectedRoleId(Number(e.target.value))}
            disabled={isSending || availableRoles.length === 0}
            displayEmpty
          >
            {availableRoles.length === 0 ? (
              <MenuItem value="" disabled>
                加载中...
              </MenuItem>
            ) : (
              availableRoles.map((role) => (
                <MenuItem key={role.id} value={role.id}>
                  {role.name}
                </MenuItem>
              ))
            )}
          </Select>
        </FormControl>

        {/* 内容输入 */}
        <TextField
          multiline
          rows={4}
          fullWidth
          placeholder="输入你的问题..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          disabled={isSending}
          size="small"
        />

        {/* 操作按钮 */}
        <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
          <Button
            size="small"
            startIcon={<CloseIcon />}
            onClick={handleCancel}
            disabled={isSending}
          >
            取消
          </Button>
          <Button
            variant="contained"
            size="small"
            endIcon={isSending ? <CircularProgress size={16} /> : <SendIcon />}
            onClick={handleSend}
            disabled={!content.trim() || !selectedRoleId || isSending}
          >
            {isSending ? '发送中...' : '发送'}
          </Button>
        </Box>
      </Box>

      <Handle type="source" position={Position.Right} />
    </Paper>
  );
});

DraftNodeComponent.displayName = 'DraftNodeComponent';
