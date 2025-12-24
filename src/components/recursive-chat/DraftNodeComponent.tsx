import { memo, useState, useEffect, useRef, useMemo } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { Handle, Position } from 'reactflow';
import { Box, Paper, TextField, Button, MenuItem, Select, FormControl, InputLabel, CircularProgress } from '@mui/material';
import { Send as SendIcon, Close as CloseIcon } from '@mui/icons-material';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { RootState } from '@/ui_system/modules/store_module';
import type { RecursiveNode } from '@/store/recursiveChatSlice';
import { deleteNode, setSelectedNode, updateNodeSize, updateNodeContent, setNodeStreaming, markNodeStreamingComplete } from '@/store/recursiveChatSlice';
import { sendRecursiveNodeMessageStream, getModels } from '@/ui_system/modules/request_client/chat';
import { aiConfig } from '@/ui_system/modules/persistence_client';
import type { Role } from '@/ui_system/modules/persistence_client/types';
import { makeSelectNode } from '@/store/recursiveChatSelectors';
import { useNotification } from '@/ui_system/modules/notification_module';

interface DraftNodeComponentProps {
  data: {
    nodeId: string; // 只传 ID（性能优化）
    isSelected: boolean;
    onSelect: () => void;
  };
}

export const DraftNodeComponent = memo(({ data }: DraftNodeComponentProps) => {
  const { toast } = useNotification();
  const dispatch = useDispatch();
  const { nodeId, isSelected } = data;
  const { currentConversationId, focusDraftInputTrigger } = useSelector((state: RootState) => state.recursiveChat);

  // 组件内部订阅自己的节点数据（细粒度订阅）
  const selectNodeData = useMemo(() => makeSelectNode(), []);
  const { node } = useSelector(
    (state: RootState) => selectNodeData(state, nodeId),
    shallowEqual
  );

  const [content, setContent] = useState(node?.content || '');
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [availableRoles, setAvailableRoles] = useState<Role[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [tempModel, setTempModel] = useState<string | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [currentProviderId, setCurrentProviderId] = useState<number | null>(null);

  // 测量节点尺寸的 ref
  const nodeRef = useRef<HTMLDivElement>(null);

  // 输入框 ref
  const inputRef = useRef<HTMLInputElement>(null);

  // 加载可用角色
  useEffect(() => {
    loadRoles();
  }, []);

  // 监听角色变化，加载对应供应商的模型列表
  useEffect(() => {
    const loadModelsForRole = async () => {
      if (!selectedRoleId || availableRoles.length === 0) {
        setAvailableModels([]);
        setCurrentProviderId(null);
        setTempModel(null);
        return;
      }

      const selectedRole = availableRoles.find(role => role.id === selectedRoleId);
      if (!selectedRole) {
        console.warn('Selected role not found in available roles');
        return;
      }

      // 如果供应商没变，不重新加载
      if (currentProviderId === selectedRole.providerId) return;

      try {
        console.log('Loading models for provider:', selectedRole.providerId);
        const models = await getModels(selectedRole.providerId);
        console.log('Loaded models:', models);
        setAvailableModels(models);
        setCurrentProviderId(selectedRole.providerId);
        setTempModel(null); // 重置临时模型选择
      } catch (error) {
        console.error('Failed to load models:', error);
        setAvailableModels([]);
      }
    };

    loadModelsForRole();
  }, [selectedRoleId, availableRoles, currentProviderId]);

  // 测量并上报节点尺寸
  useEffect(() => {
    if (!node) return;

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
  }, [node, dispatch, content]); // content 变化时重新测量

  // 监听聚焦触发器
  useEffect(() => {
    if (focusDraftInputTrigger > 0 && isSelected && inputRef.current) {
      inputRef.current.focus();
    }
  }, [focusDraftInputTrigger, isSelected]);

  // 如果节点不存在，在所有 Hooks 执行后返回
  if (!node) return null;

  const loadRoles = async () => {
    try {
      const roles = await aiConfig.getRoles(true);
      setAvailableRoles(roles);
      if (roles.length > 0 && !selectedRoleId) {
        setSelectedRoleId(roles[0].id);
      }
    } catch (error) {
      console.error('Failed to load roles:', error);
    }
  };

  const handleSend = async () => {
    if (!content.trim() || isSending || !selectedRoleId || !node) return;

    // 在函数开始时保存 node 的引用，避免在异步操作中 node 变成 undefined
    const currentNode = node;

    setIsSending(true);
    const userContent = content.trim();

    try {
      // 获取选中角色的完整信息
      const selectedRole = availableRoles.find(role => role.id === selectedRoleId);
      if (!selectedRole) {
        console.error('Selected role not found');
        setIsSending(false);
        return;
      }

      let conversationId = currentConversationId;

      // 如果没有会话ID，先创建会话
      if (!conversationId) {
        conversationId = await invoke<number>('create_recursive_conversation', {
          title: userContent.slice(0, 30),
        });

        // 重新从数据库加载会话列表
        const convs = await invoke('get_all_recursive_conversations');
        dispatch({ type: 'recursiveChat/loadConversations', payload: convs });
        dispatch({ type: 'recursiveChat/setCurrentConversation', payload: conversationId });
      }

      // 创建用户节点并保存到数据库
      const userNodeId = crypto.randomUUID();
      await invoke('create_recursive_node', {
        id: userNodeId,
        conversationId: conversationId,
        parentId: currentNode.parent_id, // 使用保存的节点引用
        role: 'user',
        content: userContent,
        aiRoleId: null,
        model: null,
        tempModel: null,
      });

      // 创建AI节点（内容初始为"思考中..."）
      const aiNodeId = crypto.randomUUID();
      await invoke('create_recursive_node', {
        id: aiNodeId,
        conversationId: conversationId,
        parentId: userNodeId, // AI节点的父节点是用户节点
        role: 'ai',
        content: '思考中...',
        aiRoleId: selectedRole.id,
        model: selectedRole.model,
        tempModel: tempModel,
      });

      // 重新加载节点，显示用户节点和AI占位节点
      const nodesList = await invoke('get_recursive_nodes', {
        conversationId: conversationId,
      });
      dispatch({ type: 'recursiveChat/loadNodes', payload: nodesList });

      // 删除草稿节点
      dispatch(deleteNode(currentNode.id));

      // 选中AI节点
      dispatch(setSelectedNode(aiNodeId));

      // 设置流式监听器
      let streamingContent = '';
      let updateTimer: NodeJS.Timeout | null = null;

      // 标记开始流式传输
      dispatch(setNodeStreaming({ id: aiNodeId, isStreaming: true }));

      const unlistenChunk = await listen<{ node_id: string; chunk: string }>('recursive-message-chunk', (event) => {
        if (event.payload.node_id !== userNodeId) return;
        streamingContent += event.payload.chunk;

        // 节流更新：每 150ms 更新一次（平衡性能和实时性）
        if (updateTimer) {
          clearTimeout(updateTimer);
        }

        updateTimer = setTimeout(() => {
          dispatch(updateNodeContent({
            id: aiNodeId,
            content: streamingContent,
          }));
          updateTimer = null;
        }, 150);
      });

      const unlistenComplete = await listen<{ node_id: string; content: string }>('recursive-message-complete', async (event) => {
        if (event.payload.node_id !== userNodeId) return;
        // 清理定时器
        if (updateTimer) {
          clearTimeout(updateTimer);
        }

        // 更新数据库中的AI节点内容
        await invoke('update_recursive_node_content', {
          nodeId: aiNodeId,
          content: event.payload.content,
        });

        // 确保Redux状态是最终内容
        dispatch(updateNodeContent({
          id: aiNodeId,
          content: event.payload.content,
        }));

        // 标记流式传输完成（触发布局重算）
        dispatch(markNodeStreamingComplete(aiNodeId));

        // 清理监听器
        unlistenChunk();
        unlistenComplete();
        unlistenError();

        setIsSending(false);
      });

      const unlistenError = await listen<{ node_id: string; error: string }>('recursive-message-error', async (event) => {
        if (event.payload.node_id !== userNodeId) return;
        const errorContent = `错误: ${event.payload.error}`;

        // 更新AI节点为错误内容
        await invoke('update_recursive_node_content', {
          nodeId: aiNodeId,
          content: errorContent,
        });

        dispatch(updateNodeContent({
          id: aiNodeId,
          content: errorContent,
        }));

        // 清理监听器
        unlistenChunk();
        unlistenComplete();
        unlistenError();

        setIsSending(false);
        toast.error(`AI请求失败: ${event.payload.error}`);
      });

      // 发送流式请求
      await sendRecursiveNodeMessageStream(userNodeId, selectedRoleId, tempModel);

    } catch (error) {
      console.error('[DraftNode] 发送失败:', error);
      toast.error(`发送失败: ${error}`);
      setIsSending(false);
    }
  };

  const handleCancel = () => {
    if (!node) return;

    // 保存节点引用
    const currentNode = node;

    // 删除草稿节点（仅前端状态，草稿节点从不持久化）
    dispatch(deleteNode(currentNode.id));

    // 如果有父节点，选中父节点；否则清空选择
    if (currentNode.parent_id) {
      dispatch(setSelectedNode(currentNode.parent_id));
    } else {
      dispatch(setSelectedNode(null));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        // Shift+Enter: 换行 (TextField 默认行为，不需要处理)
        return;
      } else {
        // Enter: 发送
        e.preventDefault();
        handleSend();
      }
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
        borderColor: isSelected ? 'success.main' : 'primary.main',
        borderStyle: 'dashed',
        boxShadow: isSelected ? '0 0 20px rgba(76, 175, 80, 0.6)' : undefined,
      }}
      elevation={4}
    >
      <Handle type="target" position={Position.Left} />

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {/* 第一行：角色选择 + 临时模型 */}
        <Box sx={{ display: 'flex', gap: 1 }}>
          {/* 角色选择 */}
          <FormControl size="small" sx={{ flex: 1 }}>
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

          {/* 临时模型选择 */}
          <FormControl size="small" sx={{ flex: 1 }}>
            <InputLabel id="temp-model-select-label">临时模型</InputLabel>
            <Select
              labelId="temp-model-select-label"
              value={tempModel || ''}
              label="临时模型"
              onChange={(e) => setTempModel(e.target.value || null)}
              disabled={isSending || !selectedRoleId}
              displayEmpty
            >
              {availableModels.map((model) => (
                <MenuItem key={model} value={model}>
                  {model}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>

        {/* 第二行：输入框 + 按钮 */}
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
          {/* 内容输入 */}
          <TextField
            multiline
            rows={4}
            sx={{ flex: 1 }}
            placeholder="输入你的问题..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isSending}
            size="small"
            inputRef={inputRef}
            variant="outlined"
            InputProps={{
              sx: {
                '& fieldset': {
                  border: 'none',
                },
              },
            }}
          />

          {/* 操作按钮 */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Button
              size="small"
              onClick={handleCancel}
              disabled={isSending}
              sx={{ minWidth: 'auto', px: 1 }}
            >
              <CloseIcon />
            </Button>
            <Button
              variant="contained"
              size="small"
              onClick={handleSend}
              disabled={!content.trim() || !selectedRoleId || isSending}
              sx={{ minWidth: 'auto', px: 1 }}
            >
              {isSending ? <CircularProgress size={16} /> : <SendIcon />}
            </Button>
          </Box>
        </Box>
      </Box>

      <Handle type="source" position={Position.Right} />
    </Paper>
  );
});

DraftNodeComponent.displayName = 'DraftNodeComponent';
