import { useSelector } from 'react-redux';
import { Box, Typography, Paper } from '@mui/material';
import type { RootState } from '@/ui_system/modules/store_module';
import type { RecursiveNode } from '@/store/recursiveChatSlice';
import { MessageContent } from '@/components/chat/MessageContent';

export function ContextPathViewer() {
  const { nodes, selectedNodeId } = useSelector((state: RootState) => state.recursiveChat);

  // 构建从根节点到选中节点的路径
  const getPathToNode = (nodeId: string | null): RecursiveNode[] => {
    if (!nodeId) return [];

    const path: RecursiveNode[] = [];
    let current: RecursiveNode | undefined = nodes[nodeId];

    while (current) {
      path.unshift(current);
      current = current.parent_id ? nodes[current.parent_id] : undefined;
    }

    return path;
  };

  const pathNodes = getPathToNode(selectedNodeId);

  if (pathNodes.length === 0) {
    return (
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          p: 4,
        }}
      >
        <Typography variant="body2" color="text.secondary" textAlign="center">
          选择一个节点以查看完整的对话路径
        </Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
      {pathNodes.map((node, index) => {
        const isUser = node.role === 'user';
        const isLast = index === pathNodes.length - 1;

        return (
          <Box
            key={node.id}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1,
            }}
          >
            {/* 角色标签 */}
            <Typography
              variant="caption"
              fontWeight="bold"
              color={isUser ? 'text.secondary' : 'primary.main'}
            >
              {isUser ? 'USER' : 'AI'}
            </Typography>

            {/* 消息气泡 */}
            <Paper
              sx={{
                p: 2,
                bgcolor: isUser ? 'grey.100' : 'primary.50',
                border: isLast ? 2 : 0,
                borderColor: 'primary.main',
              }}
              elevation={isLast ? 3 : 0}
            >
              <MessageContent
                content={node.content}
                role={node.role === 'user' ? 'user' : 'assistant'}
              />
            </Paper>
          </Box>
        );
      })}
    </Box>
  );
}
