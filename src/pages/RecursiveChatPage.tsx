import { useEffect, useCallback, useRef, useMemo, useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { Box, Paper, IconButton, Tooltip, Fab, Menu, MenuItem, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Button } from '@mui/material';
import { Add as AddIcon, Menu as MenuIcon, ChevronLeft as ChevronLeftIcon, ChevronRight as ChevronRightIcon, NavigateBefore as NavigateBeforeIcon, NavigateNext as NavigateNextIcon, Delete as DeleteIcon } from '@mui/icons-material';
import ReactFlow, {
  Node,
  Edge,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  NodeTypes,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { invoke } from '@tauri-apps/api/core';
import type { RootState } from '@/ui_system/modules/store_module';
import {
  loadConversations,
  setCurrentConversation,
  loadNodes,
  setSelectedNode,
  addNode,
  batchUpdateNodeExpanded,
  updateNodeExpanded,
  toggleLeftSidebar,
  toggleRightSidebar,
  focusDraftInput,
} from '@/store/recursiveChatSlice';
import type { RecursiveNode, RecursiveConversation } from '@/store/recursiveChatSlice';
import { RecursiveNodeComponent } from '@/components/recursive-chat/RecursiveNodeComponent';
import { DraftNodeComponent } from '@/components/recursive-chat/DraftNodeComponent';
import { ContextPathViewer } from '@/components/recursive-chat/ContextPathViewer';
import { ViewportTracker } from '@/components/recursive-chat/ViewportTracker';
import { calculateTreeLayout } from '@/utils/treeLayout';
import { findNextNodeInDirection } from '@/utils/treeNavigation';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { getContextPath, getAllNodeIds } from '@/utils/keyboardUtils';
import { loadShortcuts } from '@/store/keyboardShortcutsSlice';
import type { KeyboardShortcut } from '@/store/keyboardShortcutsSlice';
import { selectAllNodeIds, selectLayoutVersion, selectEdgeStyle, selectSelectedNodeId } from '@/store/recursiveChatSelectors';
import { useThrottle } from '@/hooks/useThrottle';
import { useNotification } from '@/ui_system/modules/notification_module';

const nodeTypes: NodeTypes = {
  recursiveNode: RecursiveNodeComponent,
  draftNode: DraftNodeComponent,
};

export function RecursiveChatPage() {
  const { toast } = useNotification();
  const dispatch = useDispatch();
  const {
    conversations,
    currentConversationId,
    nodes: stateNodes,
    leftSidebarCollapsed,
    rightSidebarCollapsed,
  } = useSelector((state: RootState) => state.recursiveChat);

  // 使用细粒度 selectors
  const nodeIds = useSelector(selectAllNodeIds);
  const selectedNodeId = useSelector(selectSelectedNodeId);
  const edgeStyle = useSelector(selectEdgeStyle);
  const layoutVersion = useSelector(selectLayoutVersion);

  // 节流布局版本，避免过于频繁的布局重算
  const layoutVersionThrottled = useThrottle(layoutVersion, 200);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // ReactFlow 实例引用，用于视角控制
  const reactFlowInstanceRef = useRef<any>(null);

  // 右键菜单和删除对话框状态
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number; conversationId: number } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<number | null>(null);

  // 保存位置信息的引用，用于方向键导航
  const positionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());

  // 加载会话列表
  useEffect(() => {
    loadConversationsList();
    loadKeyboardShortcuts();
  }, []);

  const loadConversationsList = async () => {
    try {
      const convs = await invoke<RecursiveConversation[]>('get_all_recursive_conversations');
      dispatch(loadConversations(convs));
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  };

  // 加载快捷键配置
  const loadKeyboardShortcuts = async () => {
    try {
      const shortcuts = await invoke<KeyboardShortcut[]>('get_all_keyboard_shortcuts');
      dispatch(loadShortcuts(shortcuts));
    } catch (error) {
      console.error('Failed to load keyboard shortcuts:', error);
    }
  };

  // 加载当前会话的节点
  useEffect(() => {
    if (currentConversationId) {
      loadConversationNodes(currentConversationId);
    }
  }, [currentConversationId]);

  const loadConversationNodes = async (conversationId: number) => {
    try {
      const nodesList = await invoke<RecursiveNode[]>('get_recursive_nodes', {
        conversationId,
      });
      dispatch(loadNodes(nodesList));
    } catch (error) {
      console.error('Failed to load nodes:', error);
    }
  };

  // ============================================
  // 核心优化：将节点创建和更新分离，实现细粒度更新
  // ============================================

  // 缓存节点 data 创建函数（避免每次创建新函数）
  const createNodeData = useCallback((nodeId: string, isSelected: boolean) => {
    return {
      nodeId, // 仅传 ID，组件内部自己订阅详细数据
      isSelected,
      onSelect: () => dispatch(setSelectedNode(nodeId)),
    };
  }, [dispatch]);

  // 仅在节点 ID 列表变化时重建节点数组
  useEffect(() => {
    if (nodeIds.length === 0) {
      setNodes([]);
      setEdges([]);
      return;
    }

    // 过滤出存在于 stateNodes 中的有效节点 ID（避免已删除节点触发重渲染）
    const validNodeIds = nodeIds.filter(id => stateNodes[id] !== undefined);

    // 重新计算布局
    const startTime = performance.now();
    const positions = calculateTreeLayout(stateNodes);
    const endTime = performance.now();
    console.log(`[布局计算] 节点数: ${Object.keys(stateNodes).length}, 耗时: ${(endTime - startTime).toFixed(2)}ms`);
    positionsRef.current = positions;

    // 创建 React Flow 节点（仅包含必要的不可变数据）
    const flowNodes: Node[] = validNodeIds.map((nodeId) => {
      const node = stateNodes[nodeId]!; // 已过滤，确保存在

      const position = positions.get(nodeId) || { x: 0, y: 0 };

      return {
        id: nodeId,
        type: node.role === 'draft' ? 'draftNode' : 'recursiveNode',
        position,
        // data 只包含 nodeId，组件内部自己订阅详细数据
        data: createNodeData(nodeId, nodeId === selectedNodeId),
        style: {
          width: node.role === 'draft' ? 320 : 600,
          height: node.measured_height || 120,
        },
      };
    });

    // 创建边（同样只使用有效节点）
    const flowEdges: Edge[] = validNodeIds
      .map(nodeId => stateNodes[nodeId]!)
      .filter((node): node is RecursiveNode => !!node.parent_id)
      .map(node => {
        const isInPath = selectedNodeId ? isNodeInPath(node.id) : false;
        return {
          id: `${node.parent_id}-${node.id}`,
          source: node.parent_id!,
          target: node.id,
          type: edgeStyle,
          animated: isInPath,
          style: {
            strokeWidth: 5,
            stroke: isInPath ? '#4caf50' : undefined,
          },
        };
      });

    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [nodeIds, edgeStyle, selectedNodeId, createNodeData, stateNodes]);

  // 仅当 layoutVersion 变化时重新计算布局（节流）
  useEffect(() => {
    if (nodes.length === 0) return;

    const startTime = performance.now();
    const positions = calculateTreeLayout(stateNodes);
    const endTime = performance.now();
    console.log(`[布局更新] 节点数: ${Object.keys(stateNodes).length}, 耗时: ${(endTime - startTime).toFixed(2)}ms`);
    positionsRef.current = positions;

    // 仅更新位置和尺寸，不重建 data
    setNodes((prevNodes) =>
      prevNodes.map((node) => {
        const stateNode = stateNodes[node.id];
        if (!stateNode) return node;

        const position = positions.get(node.id) || node.position;

        return {
          ...node,
          position,
          style: {
            ...node.style,
            height: stateNode.measured_height || 120,
          },
        };
      })
    );
  }, [layoutVersionThrottled, stateNodes]);

  // 仅更新选中状态（不触发节点重建）
  useEffect(() => {
    setNodes((nds) =>
      nds.map((node) => ({
        ...node,
        data: {
          ...node.data,
          isSelected: node.id === selectedNodeId,
        },
      }))
    );

    // 更新边的高亮状态
    setEdges((eds) =>
      eds.map((edge) => {
        const isInPath = selectedNodeId ? isNodeInPath(edge.target) : false;
        return {
          ...edge,
          type: edgeStyle,
          animated: isInPath,
          style: {
            strokeWidth: 5,
            stroke: isInPath ? '#4caf50' : undefined,
          },
        };
      })
    );
  }, [selectedNodeId, edgeStyle]);

  // 方向键导航
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // 如果用户在输入框中，不处理方向键
      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
        return;
      }

      let direction: 'up' | 'down' | 'left' | 'right' | null = null;

      switch (event.key) {
        case 'ArrowUp':
          direction = 'up';
          break;
        case 'ArrowDown':
          direction = 'down';
          break;
        case 'ArrowLeft':
          direction = 'left';
          break;
        case 'ArrowRight':
          direction = 'right';
          break;
        default:
          return;
      }

      if (direction) {
        event.preventDefault(); // 阻止默认的滚动行为

        // 按下 Shift 时，移动视角（硬编码）
        if (event.shiftKey) {
          if (!reactFlowInstanceRef.current) return;
          const { getViewport, setViewport } = reactFlowInstanceRef.current;
          const viewport = getViewport();
          const panStep = 100; // 每次移动的像素距离

          const newViewport = { ...viewport };
          switch (direction) {
            case 'up':
              newViewport.y += panStep;
              break;
            case 'down':
              newViewport.y -= panStep;
              break;
            case 'left':
              newViewport.x += panStep;
              break;
            case 'right':
              newViewport.x -= panStep;
              break;
          }
          setViewport(newViewport, { duration: 200 });
          return;
        }

        // 如果没有选中节点，不处理
        if (!selectedNodeId) return;

        // 按下 Ctrl 时，滚动选中节点内容
        if (event.ctrlKey && (direction === 'up' || direction === 'down')) {
          const selectedNodeContent = document.querySelector(
            `.node-content-scrollable[data-node-id="${selectedNodeId}"]`
          ) as HTMLElement;

          if (selectedNodeContent) {
            const scrollAmount = 40; // 每次滚动的像素数
            selectedNodeContent.scrollTop += direction === 'down' ? scrollAmount : -scrollAmount;
          }
          return;
        }

        // 没有按修饰键时，导航到其他节点
        const nextNodeId = findNextNodeInDirection(
          selectedNodeId,
          direction,
          stateNodes,
          positionsRef.current
        );

        if (nextNodeId) {
          dispatch(setSelectedNode(nextNodeId));
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNodeId, stateNodes, dispatch]);

  // 全局Ctrl+滚轮：滚动选中节点内容
  useEffect(() => {
    const handleGlobalWheel = (e: WheelEvent) => {
      // 只处理按下Ctrl的情况
      if (!e.ctrlKey || !selectedNodeId) return;

      // 检查事件目标是否在节点内部
      const target = e.target as HTMLElement;
      const isInsideNode = target.closest('.react-flow__node');

      // 如果已经在节点内部，节点组件会处理，这里不需要处理
      if (isInsideNode) return;

      // 在空白区域按Ctrl+滚轮，滚动选中的节点
      const selectedNodeContent = document.querySelector(
        `.node-content-scrollable[data-node-id="${selectedNodeId}"]`
      ) as HTMLElement;

      if (selectedNodeContent) {
        e.preventDefault();
        e.stopPropagation();
        selectedNodeContent.scrollTop += e.deltaY;
      }
    };

    // 使用捕获阶段
    window.addEventListener('wheel', handleGlobalWheel, { passive: false, capture: true });
    return () => window.removeEventListener('wheel', handleGlobalWheel, { capture: true });
  }, [selectedNodeId]);

  // 检查节点是否在选中节点的路径上
  const isNodeInPath = useCallback((nodeId: string): boolean => {
    if (!selectedNodeId) return false;

    let current: RecursiveNode | undefined = stateNodes[selectedNodeId];
    while (current) {
      if (current.id === nodeId) return true;
      current = current.parent_id ? stateNodes[current.parent_id] : undefined;
    }
    return false;
  }, [selectedNodeId, stateNodes]);

  // 创建新会话 - 清空状态并创建一个草稿节点
  const handleCreateNewConversation = () => {
    dispatch(setCurrentConversation(null));

    // 创建一个临时的草稿节点
    const draftNodeId = `draft-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const draftNode: RecursiveNode = {
      id: draftNodeId,
      conversation_id: 0, // 临时ID，发送消息时会更新
      parent_id: null,
      role: 'draft',
      content: '',
      expanded: true,
      created_at: Date.now() / 1000,
      targetZoom: 1.5, // 创建新对话时自动缩放到 1.5 倍
    };

    dispatch(addNode(draftNode));
    dispatch(setSelectedNode(draftNodeId));
  };

  // 添加子节点草稿（在选中节点下方）
  const handleAddChildDraft = () => {
    if (!selectedNodeId) {
      toast.warning('请先选中一个节点');
      return;
    }

    if (!currentConversationId) {
      toast.warning('请先创建会话');
      return;
    }

    // 创建草稿节点，父节点是当前选中的节点
    const draftNodeId = `draft-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const draftNode: RecursiveNode = {
      id: draftNodeId,
      conversation_id: currentConversationId,
      parent_id: selectedNodeId,
      role: 'draft',
      content: '',
      expanded: true,
      created_at: Date.now() / 1000,
    };

    dispatch(addNode(draftNode));
    dispatch(setSelectedNode(draftNodeId));
  };

  // 创建同级草稿节点
  const handleAddSiblingDraft = () => {
    if (!selectedNodeId) {
      toast.warning('请先选中一个节点');
      return;
    }

    if (!currentConversationId) {
      toast.warning('请先创建会话');
      return;
    }

    const selectedNode = stateNodes[selectedNodeId];
    if (!selectedNode) return;

    // 创建草稿节点，父节点与当前选中节点相同
    const draftNodeId = `draft-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const draftNode: RecursiveNode = {
      id: draftNodeId,
      conversation_id: currentConversationId,
      parent_id: selectedNode.parent_id, // 与选中节点共享父节点
      role: 'draft',
      content: '',
      expanded: true,
      created_at: Date.now() / 1000,
    };

    dispatch(addNode(draftNode));
    dispatch(setSelectedNode(draftNodeId));
  };

  // 切换到上一个会话
  const handlePreviousConversation = () => {
    if (conversations.length === 0 || !currentConversationId) return;

    const currentIndex = conversations.findIndex(conv => conv.id === currentConversationId);
    if (currentIndex !== -1 && currentIndex < conversations.length - 1) {
      dispatch(setCurrentConversation(conversations[currentIndex + 1].id));
    }
  };

  // 切换到下一个会话
  const handleNextConversation = () => {
    if (conversations.length === 0 || !currentConversationId) return;

    const currentIndex = conversations.findIndex(conv => conv.id === currentConversationId);
    if (currentIndex > 0) {
      dispatch(setCurrentConversation(conversations[currentIndex - 1].id));
    }
  };

  // 批量更新节点展开状态并同步到数据库
  const batchUpdateExpandedState = useCallback(async (nodeIds: string[], expanded: boolean) => {
    // 更新 Redux 状态
    dispatch(batchUpdateNodeExpanded({ ids: nodeIds, expanded }));

    // 批量更新数据库
    try {
      await Promise.all(
        nodeIds.map(id =>
          invoke('update_recursive_node_expanded', {
            nodeId: id,
            expanded,
          })
        )
      );
    } catch (error) {
      console.error('Failed to update node expanded state:', error);
    }
  }, [dispatch]);

  // 快捷键处理器
  const keyboardHandlers = useMemo(() => ({
    // 切换选中节点展开/收起
    toggle_selected_node: () => {
      if (!selectedNodeId) return;
      const node = stateNodes[selectedNodeId];
      if (!node) return;

      const newExpanded = !node.expanded;
      dispatch(updateNodeExpanded({ id: selectedNodeId, expanded: newExpanded }));
      invoke('update_recursive_node_expanded', { nodeId: selectedNodeId, expanded: newExpanded });
    },

    // 切换上下文通路展开/收起
    toggle_context_path: () => {
      if (!selectedNodeId) return;
      const pathNodeIds = getContextPath(selectedNodeId, stateNodes);

      // 检查通路中是否有收起的节点
      const hasCollapsed = pathNodeIds.some(id => !stateNodes[id]?.expanded);

      // 如果有收起的节点,则全部展开;否则全部收起
      if (hasCollapsed) {
        const nodesToExpand = pathNodeIds.filter(id => !stateNodes[id]?.expanded);
        if (nodesToExpand.length > 0) {
          batchUpdateExpandedState(nodesToExpand, true);
        }
      } else {
        const nodesToCollapse = pathNodeIds.filter(id => stateNodes[id]?.expanded);
        if (nodesToCollapse.length > 0) {
          batchUpdateExpandedState(nodesToCollapse, false);
        }
      }
    },

    // 切换所有节点展开/收起
    toggle_all_nodes: () => {
      const allNodeIds = getAllNodeIds(stateNodes);

      // 检查是否有收起的节点
      const hasCollapsed = allNodeIds.some(id => !stateNodes[id]?.expanded);

      // 如果有收起的节点,则全部展开;否则全部收起
      if (hasCollapsed) {
        const nodesToExpand = allNodeIds.filter(id => !stateNodes[id]?.expanded);
        if (nodesToExpand.length > 0) {
          batchUpdateExpandedState(nodesToExpand, true);
        }
      } else {
        const nodesToCollapse = allNodeIds.filter(id => stateNodes[id]?.expanded);
        if (nodesToCollapse.length > 0) {
          batchUpdateExpandedState(nodesToCollapse, false);
        }
      }
    },

    // 创建子节点
    create_child_draft: handleAddChildDraft,

    // 创建同级节点
    create_sibling_draft: handleAddSiblingDraft,

    // 聚焦草稿节点输入框
    focus_draft_input: () => {
      if (!selectedNodeId) return;
      const node = stateNodes[selectedNodeId];
      if (!node || node.role !== 'draft') return;

      dispatch(focusDraftInput());
    },

    // 视角放大
    viewport_zoom_in: () => {
      if (!reactFlowInstanceRef.current) return;
      const { zoomIn } = reactFlowInstanceRef.current;
      if (zoomIn) zoomIn();
    },

    // 视角缩小
    viewport_zoom_out: () => {
      if (!reactFlowInstanceRef.current) return;
      const { zoomOut } = reactFlowInstanceRef.current;
      if (zoomOut) zoomOut();
    },
  }), [selectedNodeId, stateNodes, dispatch, batchUpdateExpandedState]);

  // 注册快捷键
  useKeyboardShortcuts(keyboardHandlers);

  // 处理右键菜单
  const handleContextMenu = (event: React.MouseEvent, conversationId: number) => {
    event.preventDefault();
    setContextMenu({
      mouseX: event.clientX,
      mouseY: event.clientY,
      conversationId,
    });
  };

  // 关闭右键菜单
  const handleCloseContextMenu = () => {
    setContextMenu(null);
  };

  // 打开删除确认对话框
  const handleDeleteClick = () => {
    if (contextMenu) {
      setConversationToDelete(contextMenu.conversationId);
      setDeleteDialogOpen(true);
      handleCloseContextMenu();
    }
  };

  // 确认删除会话
  const handleConfirmDelete = async () => {
    if (!conversationToDelete) return;

    try {
      await invoke('delete_recursive_conversation', {
        conversationId: conversationToDelete,
      });

      // 如果删除的是当前会话,清空选择
      if (conversationToDelete === currentConversationId) {
        dispatch(setCurrentConversation(null));
      }

      // 重新加载会话列表
      await loadConversationsList();

      setDeleteDialogOpen(false);
      setConversationToDelete(null);
    } catch (error) {
      console.error('Failed to delete conversation:', error);
      toast.error('删除会话失败');
    }
  };

  // 取消删除
  const handleCancelDelete = () => {
    setDeleteDialogOpen(false);
    setConversationToDelete(null);
  };

  // 处理边的连接
  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  // 保存 ReactFlow 实例
  const onInit = useCallback((instance: any) => {
    reactFlowInstanceRef.current = instance;
  }, []);

  return (
    <Box sx={{
      position: 'relative',
      height: '100%',
      width: '100%',
      overflow: 'hidden',
    }}>
      {/* 左侧会话列表 - 覆盖式侧边栏 */}
      <Paper
        sx={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: 280,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 0,
          borderRight: 1,
          borderColor: 'divider',
          overflow: 'hidden',
          zIndex: 1000,
          transform: leftSidebarCollapsed ? 'translateX(-100%)' : 'translateX(0)',
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: leftSidebarCollapsed ? 'none' : '2px 0 8px rgba(0, 0, 0, 0.15)',
        }}
      >
        <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          {conversations.map((conv) => {
            // 计算该会话的节点数量
            const nodeCount = conv.id === currentConversationId
              ? Object.keys(stateNodes).length
              : 0; // 对非当前会话,暂不计算(避免性能问题)

            // 格式化更新时间
            const updatedDate = new Date(conv.updated_at * 1000).toLocaleString('zh-CN', {
              year: 'numeric',
              month: '2-digit',
              day: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <Box
                key={conv.id}
                sx={{
                  p: 2,
                  cursor: 'pointer',
                  bgcolor: conv.id === currentConversationId ? 'action.selected' : 'transparent',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
                onClick={() => dispatch(setCurrentConversation(conv.id))}
                onContextMenu={(e) => handleContextMenu(e, conv.id)}
              >
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.5 }}>
                  <Box sx={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {conv.title}
                  </Box>
                  {conv.id === currentConversationId && (
                    <Box sx={{
                      ml: 1,
                      fontSize: '0.75rem',
                      color: 'text.secondary',
                      flexShrink: 0,
                    }}>
                      {nodeCount}
                    </Box>
                  )}
                </Box>
                <Box sx={{
                  fontSize: '0.7rem',
                  color: 'text.disabled',
                }}>
                  {updatedDate}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Paper>

      {/* 遮罩层 - 点击关闭侧边栏 */}
      {!leftSidebarCollapsed && (
        <Box
          sx={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: '100%',
            height: '100%',
            bgcolor: 'rgba(0, 0, 0, 0.3)',
            zIndex: 999,
            animation: 'fadeIn 0.3s ease-in-out',
            '@keyframes fadeIn': {
              from: { opacity: 0 },
              to: { opacity: 1 },
            },
          }}
          onClick={() => dispatch(toggleLeftSidebar())}
        />
      )}

      {/* 主内容区域 - React Flow */}
      <Box sx={{ position: 'relative', height: '100%', width: '100%', overflow: 'hidden' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onInit={onInit}
          nodeTypes={nodeTypes}
          fitView
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={true}
          minZoom={0.1}
          maxZoom={2}
          defaultEdgeOptions={{
            animated: false,
            type: edgeStyle,
          }}
          // 禁用拖拽重新布局，因为我们使用自动布局
          panOnDrag={true}
          zoomOnScroll={true}
          zoomOnPinch={true}
        >
          <Controls />
          <Background />
          <ViewportTracker selectedNodeId={selectedNodeId} />
        </ReactFlow>

        {/* 左上角按钮组 */}
        <Box sx={{ position: 'absolute', top: 16, left: 16, zIndex: 10, display: 'flex', gap: 1 }}>
          {/* 切换左侧栏按钮 */}
          <Tooltip title={leftSidebarCollapsed ? "展开历史记录" : "收起历史记录"}>
            <IconButton
              onClick={() => dispatch(toggleLeftSidebar())}
              sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
            >
              <MenuIcon />
            </IconButton>
          </Tooltip>

          {/* 新建会话按钮 */}
          <Tooltip title="新建会话">
            <IconButton
              onClick={handleCreateNewConversation}
              sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
            >
              <AddIcon />
            </IconButton>
          </Tooltip>

          {/* 上一个会话按钮 */}
          <Tooltip title="上一个会话">
            <span>
              <IconButton
                onClick={handlePreviousConversation}
                disabled={!currentConversationId}
                sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
              >
                <NavigateBeforeIcon />
              </IconButton>
            </span>
          </Tooltip>

          {/* 下一个会话按钮 */}
          <Tooltip title="下一个会话">
            <span>
              <IconButton
                onClick={handleNextConversation}
                disabled={!currentConversationId}
                sx={{ bgcolor: 'background.paper', boxShadow: 1 }}
              >
                <NavigateNextIcon />
              </IconButton>
            </span>
          </Tooltip>
        </Box>

        {/* 添加子节点按钮 - 固定在右上角 */}
        <Box sx={{ position: 'absolute', top: 16, right: rightSidebarCollapsed ? 72 : 16, zIndex: 10, transition: 'right 0.3s cubic-bezier(0.4, 0, 0.2, 1)' }}>
          <Tooltip title={selectedNodeId ? "在选中节点下添加子节点" : "请先选中一个节点"}>
            <span>
              <Fab
                color="primary"
                size="small"
                onClick={handleAddChildDraft}
                disabled={!selectedNodeId || !currentConversationId}
              >
                <AddIcon />
              </Fab>
            </span>
          </Tooltip>
        </Box>
      </Box>

      {/* 右侧上下文查看器 - 覆盖式侧边栏 */}
      <Paper
        sx={{
          position: 'absolute',
          right: 0,
          top: 0,
          width: 400,
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 0,
          borderLeft: 1,
          borderColor: 'divider',
          overflow: 'hidden',
          zIndex: 1000,
          transform: rightSidebarCollapsed ? 'translateX(100%)' : 'translateX(0)',
          transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          boxShadow: rightSidebarCollapsed ? 'none' : '-2px 0 8px rgba(0, 0, 0, 0.15)',
        }}
      >
        {/* 侧边栏顶部按钮 */}
        <Box sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          p: 1,
          borderBottom: 1,
          borderColor: 'divider',
        }}>
          <Box sx={{ fontWeight: 'medium', fontSize: '0.9rem', ml: 1 }}>上下文路径</Box>
          <Tooltip title="收起右侧栏">
            <IconButton
              onClick={() => dispatch(toggleRightSidebar())}
              size="small"
            >
              <ChevronRightIcon />
            </IconButton>
          </Tooltip>
        </Box>

        <Box sx={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          <ContextPathViewer />
        </Box>
      </Paper>

      {/* 展开右侧栏按钮 - 固定在右侧边缘 */}
      {rightSidebarCollapsed && (
        <Tooltip title="展开右侧栏">
          <IconButton
            onClick={() => dispatch(toggleRightSidebar())}
            sx={{
              position: 'absolute',
              top: 16,
              right: 16,
              zIndex: 1001,
              bgcolor: 'background.paper',
              boxShadow: 1,
            }}
          >
            <ChevronLeftIcon />
          </IconButton>
        </Tooltip>
      )}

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
          删除会话
        </MenuItem>
      </Menu>

      {/* 删除确认对话框 */}
      <Dialog
        open={deleteDialogOpen}
        onClose={handleCancelDelete}
      >
        <DialogTitle>确认删除</DialogTitle>
        <DialogContent>
          <DialogContentText>
            确定要删除这个会话吗？此操作将删除会话及其所有节点,无法撤销。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDelete}>取消</Button>
          <Button onClick={handleConfirmDelete} color="error" variant="contained">
            删除
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
