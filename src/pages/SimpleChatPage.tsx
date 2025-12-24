// 简化版 AI 聊天页面 - 真正的简化版
// 核心思想：不用全局事件监听，直接在发送时处理流式响应

import { useState, useEffect, useRef } from 'react';
import { Box, TextField, Button, Paper, Typography, IconButton, Drawer, List, ListItemButton, ListItemText, Select, MenuItem, FormControl, Switch, FormControlLabel, Menu, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, Avatar } from '@mui/material';
import { Send, ChevronLeft, ChevronRight, Add, AttachFile, Delete, ContentCopy, ErrorOutline } from '@mui/icons-material';
import { listen } from '@/ui_system/services/tauri';
import { aiConfig, aiChat, imageClient } from '@/ui_system/modules/persistence_client';
import { sendConversationMessage, sendConversationMessageStream } from '@/ui_system/modules/request_client/chat';
import type { Role, Conversation, Message } from '@/ui_system/modules/persistence_client';
import { ImagePreview } from '@/components/ImagePreview';
import { MessageContent } from '@/components/chat/MessageContent';
import '@/components/chat/MessageContent.css';
import { convertFileSrc } from '@tauri-apps/api/core';
import { useLocalStorage } from '@/ui_system/hooks';
import { useNotification } from '@/ui_system/modules/notification_module';

export function SimpleChatPage() {
  const { toast } = useNotification();
  // 状态管理
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [enableStreaming, setEnableStreaming] = useState(true); // 流式开关
  const [selectedImages, setSelectedImages] = useState<string[]>([]); // 选中的图片路径数组
  const [contextMenu, setContextMenu] = useState<{ mouseX: number; mouseY: number; conversationId: number } | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<number | null>(null);
  const [currentRoleAvatarUrl, setCurrentRoleAvatarUrl] = useState<string | null>(null);
  const [fontSize] = useLocalStorage<number>('chatFontSize', 16);
  const [copiedMessageId, setCopiedMessageId] = useState<number | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingTextRef = useRef<string>('');
  const skipLoadMessages = useRef(false); // 标记：跳过 loadMessages
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 初始化：加载角色列表
  useEffect(() => {
    loadRoles();
  }, []);

  // 当选择角色时，加载该角色的会话列表
  useEffect(() => {
    if (selectedRoleId && roles.length > 0) {
      loadConversations();
      setCurrentConversationId(null);
      setMessages([]);

      // 加载角色头像
      const role = roles.find(r => r.id === selectedRoleId);
      if (role?.avatarPath) {
        imageClient.getImagePath(role.avatarPath)
          .then(fullPath => {
            const url = convertFileSrc(fullPath);
            setCurrentRoleAvatarUrl(url);
            console.log('Role avatar loaded:', url);
          })
          .catch(err => {
            console.error('Failed to load role avatar:', err);
            setCurrentRoleAvatarUrl(null);
          });
      } else {
        console.log('No avatar path for role:', role);
        setCurrentRoleAvatarUrl(null);
      }
    }
  }, [selectedRoleId, roles]);

  // 当选择会话时，加载消息列表
  useEffect(() => {
    if (currentConversationId) {
      // 如果是刚创建的会话，跳过加载
      if (skipLoadMessages.current) {
        skipLoadMessages.current = false;
        return;
      }
      loadMessages();
    } else {
      setMessages([]);
    }
  }, [currentConversationId]);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  async function loadRoles() {
    try {
      const roleList = await aiConfig.getRoles();
      setRoles(roleList);
      if (roleList.length > 0 && !selectedRoleId) {
        setSelectedRoleId(roleList[0].id!);
      }
    } catch (error) {
      console.error('Failed to load roles:', error);
    }
  }

  async function loadConversations() {
    if (!selectedRoleId) return;
    try {
      const convList = await aiChat.getConversationsByRole(selectedRoleId);
      setConversations(convList);
    } catch (error) {
      console.error('Failed to load conversations:', error);
    }
  }

  async function loadMessages() {
    if (!currentConversationId) return;
    try {
      console.log('Loading messages for conversation:', currentConversationId);
      const msgList = await aiChat.getMessages(currentConversationId);
      console.log('Loaded messages:', msgList);
      setMessages(msgList);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  }

  // 处理图片选择
  async function handleImageSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const files = event.target.files;
    if (!files || files.length === 0) return;

    try {
      const uploadPromises = Array.from(files).map(async (file) => {
        // 检查文件类型
        if (!file.type.startsWith('image/')) {
          console.error('Not an image file:', file.name);
          return null;
        }

        // 转换为 base64
        const base64 = await imageClient.fileToBase64(file);
        const extension = imageClient.getFileExtension(file.name);

        // 上传图片
        const relativePath = await imageClient.uploadChatImage(base64, extension);
        return relativePath;
      });

      const paths = await Promise.all(uploadPromises);
      const validPaths = paths.filter((p): p is string => p !== null);
      setSelectedImages(prev => [...prev, ...validPaths]);
    } catch (error) {
      console.error('Failed to upload images:', error);
      toast.error('图片上传失败');
    }

    // 清空 input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  // 移除选中的图片
  function handleRemoveImage(index: number) {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
  }

  // 发送消息 - 根据开关选择流式或非流式
  async function handleSend() {
    if ((!inputText.trim() && selectedImages.length === 0) || !selectedRoleId || isStreaming) return;

    const text = inputText.trim();
    const imagePaths = selectedImages.length > 0 ? selectedImages : undefined;
    setInputText('');
    setSelectedImages([]); // 清空选中的图片

    try {
      let conversationId = currentConversationId;

      // 如果没有当前会话，创建新会话
      if (!conversationId) {
        conversationId = await aiChat.createConversation(
          selectedRoleId,
          text.slice(0, 30)
        );
        skipLoadMessages.current = true; // 标记：不要加载
        setCurrentConversationId(conversationId);
        // 立即刷新会话列表，让新会话出现在侧边栏
        await loadConversations();
      }

      // 立即添加用户消息到界面
      const userMessage: Message = {
        id: Date.now(),
        conversation_id: conversationId,
        role: 'user',
        content: text,
        image_paths: imagePaths || null,
        created_at: Math.floor(Date.now() / 1000),
      };
      setMessages(prev => [...prev, userMessage]);

      if (enableStreaming) {
        // 流式模式
        setIsStreaming(true);
        setStreamingText('');
        streamingTextRef.current = ''; // 清空 ref

        // 设置一次性监听器来处理这次请求
        const unlistenChunk = await listen<string>('message-chunk', (chunk) => {
          setStreamingText(prev => {
            const newText = prev + chunk;
            streamingTextRef.current = newText; // 同步更新 ref
            return newText;
          });
        });

        const unlistenComplete = await listen('message-complete', async () => {
          console.log('Stream complete');
          // 使用 ref 获取最新的 streamingText
          const finalText = streamingTextRef.current;
          console.log('Final text:', finalText);
          // 直接把流式文本作为 AI 消息添加到列表
          const aiMessage: Message = {
            id: Date.now() + 1,
            conversation_id: conversationId,
            role: 'assistant',
            content: finalText,
            image_paths: null,
            created_at: Math.floor(Date.now() / 1000),
          };
          setMessages(prev => [...prev, aiMessage]);
          setIsStreaming(false);
          setStreamingText('');
          streamingTextRef.current = '';
          // 清理所有监听器
          unlistenChunk();
          unlistenComplete();
          unlistenError();
        });

        const unlistenError = await listen<string>('message-error', (error) => {
          console.error('Stream error:', error);
          // 添加错误消息到界面
          const errorMessage: Message = {
            id: Date.now() + 2,
            conversation_id: conversationId,
            role: 'error',
            content: error,
            image_paths: null,
            created_at: Math.floor(Date.now() / 1000),
          };
          setMessages(prev => [...prev, errorMessage]);
          setIsStreaming(false);
          setStreamingText('');
          streamingTextRef.current = '';
          // 清理所有监听器
          unlistenChunk();
          unlistenComplete();
          unlistenError();
        });

        // 发送流式请求
        await sendConversationMessageStream(conversationId, text, imagePaths);
      } else {
        // 非流式模式
        setIsStreaming(true);

        try {
          // 发送非流式请求
          const response = await sendConversationMessage(conversationId, text, imagePaths);

          // 添加 AI 回复到界面
          const aiMessage: Message = {
            id: Date.now() + 1,
            conversation_id: conversationId,
            role: 'assistant',
            content: response,
            image_paths: null,
            created_at: Math.floor(Date.now() / 1000),
          };
          setMessages(prev => [...prev, aiMessage]);
        } catch (error) {
          console.error('Failed to get response:', error);
          // 添加错误消息到界面
          const errorMessage: Message = {
            id: Date.now() + 1,
            conversation_id: conversationId,
            role: 'error',
            content: String(error),
            image_paths: null,
            created_at: Math.floor(Date.now() / 1000),
          };
          setMessages(prev => [...prev, errorMessage]);
        } finally {
          setIsStreaming(false);
        }
      }

    } catch (error) {
      console.error('Failed to send message:', error);
      // 添加错误消息到界面
      const conversationId = currentConversationId || 0;
      const errorMessage: Message = {
        id: Date.now() + 2,
        conversation_id: conversationId,
        role: 'error',
        content: String(error),
        image_paths: null,
        created_at: Math.floor(Date.now() / 1000),
      };
      setMessages(prev => [...prev, errorMessage]);
      setIsStreaming(false);
      setStreamingText('');
    }
  }

  function formatDate(timestamp: number) {
    const date = new Date(timestamp * 1000);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    } else if (diffDays === 1) {
      return '昨天';
    } else if (diffDays < 7) {
      return `${diffDays}天前`;
    } else {
      return date.toLocaleDateString('zh-CN');
    }
  }

  // 复制消息内容
  async function handleCopyMessage(messageId: number, content: string) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMessageId(messageId);
      setTimeout(() => {
        setCopiedMessageId(null);
      }, 2000);
    } catch (error) {
      console.error('Failed to copy message:', error);
      toast.error('复制失败');
    }
  }

  // 处理右键菜单
  function handleContextMenu(event: React.MouseEvent, conversationId: number) {
    event.preventDefault();
    setContextMenu({
      mouseX: event.clientX,
      mouseY: event.clientY,
      conversationId,
    });
  }

  // 关闭右键菜单
  function handleCloseContextMenu() {
    setContextMenu(null);
  }

  // 打开删除确认对话框
  function handleDeleteClick() {
    if (contextMenu) {
      setConversationToDelete(contextMenu.conversationId);
      setDeleteDialogOpen(true);
      handleCloseContextMenu();
    }
  }

  // 确认删除会话
  async function handleConfirmDelete() {
    if (!conversationToDelete) return;

    try {
      await aiChat.deleteConversation(conversationToDelete);

      // 如果删除的是当前会话，清空消息列表
      if (conversationToDelete === currentConversationId) {
        setCurrentConversationId(null);
        setMessages([]);
      }

      // 从列表中移除该会话
      setConversations(prev => prev.filter(conv => conv.id !== conversationToDelete));

      setDeleteDialogOpen(false);
      setConversationToDelete(null);
    } catch (error) {
      console.error('Failed to delete conversation:', error);
      toast.error('删除会话失败');
    }
  }

  // 取消删除
  function handleCancelDelete() {
    setDeleteDialogOpen(false);
    setConversationToDelete(null);
  }

  return (
    <Box sx={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* 主聊天区域 */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* 角色选择器 */}
        <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', gap: 1, alignItems: 'center' }}>
          <FormControl fullWidth size="small">
            <Select
              value={selectedRoleId || ''}
              onChange={(e) => setSelectedRoleId(e.target.value as number)}
              displayEmpty
            >
              {roles.map((role) => (
                <MenuItem key={role.id} value={role.id!}>
                  {role.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button
            variant="outlined"
            startIcon={<Add />}
            onClick={() => {
              setCurrentConversationId(null);
              setMessages([]);
            }}
            sx={{ minWidth: 120 }}
          >
            新对话
          </Button>
        </Box>

        {/* 消息列表 */}
        <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
          {messages.map((msg, index) => {
            // 错误消息特殊渲染
            if (msg.role === 'error') {
              return (
                <Box
                  key={msg.id || index}
                  sx={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 1,
                    mb: 2,
                  }}
                >
                  {/* 错误图标 */}
                  <Avatar
                    sx={{
                      width: 48,
                      height: 48,
                      bgcolor: 'error.main',
                      fontSize: '1.2rem'
                    }}
                  >
                    <ErrorOutline />
                  </Avatar>

                  {/* 错误消息内容 */}
                  <Paper
                    elevation={1}
                    sx={{
                      p: 2,
                      maxWidth: '90%',
                      bgcolor: 'error.light',
                      border: 1,
                      borderColor: 'error.main',
                      fontSize: `${fontSize}px`,
                    }}
                  >
                    <Typography variant="subtitle2" color="error.dark" sx={{ fontWeight: 'bold', mb: 1 }}>
                      错误
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                      {msg.content}
                    </Typography>
                  </Paper>
                </Box>
              );
            }

            // 正常消息渲染
            return (
            <Box
              key={msg.id || index}
              sx={{
                display: 'flex',
                flexDirection: msg.role === 'user' ? 'row-reverse' : 'column',
                alignItems: msg.role === 'user' ? 'center' : 'flex-start',
                gap: msg.role === 'user' ? 1 : 0,
                mb: 2,
              }}
            >
              {/* 头像 */}
              <Avatar
                src={msg.role === 'assistant' ? currentRoleAvatarUrl || undefined : undefined}
                sx={{
                  width: 48,
                  height: 48,
                  mb: msg.role === 'user' ? 0 : 1,
                  bgcolor: msg.role === 'user' ? 'primary.main' : 'grey.400',
                  fontSize: '1.2rem'
                }}
              >
                {msg.role === 'user' ? '你' : 'AI'}
              </Avatar>

              {/* 消息内容 */}
              <Box sx={{ display: 'flex', flexDirection: 'column', maxWidth: msg.role === 'user' ? '70%' : '90%' }}>
                <Paper
                  elevation={1}
                  sx={{
                    p: 2,
                    bgcolor: msg.role === 'user' ? 'primary.light' : 'background.paper',
                    fontSize: `${fontSize}px`,
                  }}
                >
                  <MessageContent content={msg.content} role={msg.role} fontSize={fontSize} />
                  {/* 显示图片附件 */}
                  {msg.image_paths && msg.image_paths.length > 0 && (
                    <Box sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                      {msg.image_paths.map((imgPath, idx) => (
                        <ImagePreview key={idx} relativePath={imgPath} maxWidth={150} maxHeight={150} />
                      ))}
                    </Box>
                  )}
                </Paper>

                {/* AI 消息的复制按钮 */}
                {msg.role === 'assistant' && (
                  <Box sx={{ mt: 0.5, display: 'flex', justifyContent: 'flex-start' }}>
                    <Button
                      size="small"
                      startIcon={<ContentCopy />}
                      onClick={() => handleCopyMessage(msg.id, msg.content)}
                      sx={{
                        minWidth: 'auto',
                        fontSize: '0.75rem',
                        py: 0.5,
                        px: 1,
                        color: 'text.secondary',
                        '&:hover': {
                          bgcolor: 'action.hover',
                        },
                      }}
                    >
                      {copiedMessageId === msg.id ? '已复制' : '复制'}
                    </Button>
                  </Box>
                )}
              </Box>
            </Box>
            );
          })}

          {/* 流式消息 */}
          {isStreaming && (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', mb: 2 }}>
              {/* AI 头像 */}
              <Avatar
                src={currentRoleAvatarUrl || undefined}
                sx={{
                  width: 48,
                  height: 48,
                  mb: 1,
                  bgcolor: 'grey.400',
                  fontSize: '1.2rem'
                }}
              >
                AI
              </Avatar>

              <Paper elevation={1} sx={{ p: 2, maxWidth: '90%', alignSelf: 'flex-start', fontSize: `${fontSize}px` }}>
                <MessageContent content={streamingText + '▊'} role="assistant" fontSize={fontSize} />
              </Paper>
            </Box>
          )}

          <div ref={messagesEndRef} />
        </Box>

        {/* 输入框 */}
        <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
          {/* 流式开关 */}
          <Box sx={{ mb: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <FormControlLabel
              control={
                <Switch
                  checked={enableStreaming}
                  onChange={(e) => setEnableStreaming(e.target.checked)}
                  size="small"
                />
              }
              label="流式输出"
            />

            {/* 图片选择按钮 */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleImageSelect}
            />
            <Button
              size="small"
              startIcon={<AttachFile />}
              onClick={() => fileInputRef.current?.click()}
              disabled={isStreaming}
            >
              添加图片
            </Button>
          </Box>

          {/* 图片预览区域 */}
          {selectedImages.length > 0 && (
            <Box sx={{ mb: 1, display: 'flex', flexWrap: 'wrap', gap: 1, p: 1, bgcolor: 'grey.50', borderRadius: 1 }}>
              {selectedImages.map((imgPath, idx) => (
                <ImagePreview
                  key={idx}
                  relativePath={imgPath}
                  maxWidth={100}
                  maxHeight={100}
                  removable
                  onRemove={() => handleRemoveImage(idx)}
                />
              ))}
            </Box>
          )}

          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField
              fullWidth
              multiline
              maxRows={4}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="输入消息... (Enter 发送, Shift+Enter 换行)"
              disabled={isStreaming}
            />
            <Button
              variant="contained"
              onClick={handleSend}
              disabled={(!inputText.trim() && selectedImages.length === 0) || isStreaming}
              sx={{ minWidth: 80 }}
            >
              <Send />
            </Button>
          </Box>
        </Box>
      </Box>

      {/* 右侧会话列表 */}
      <Drawer
        anchor="right"
        variant="persistent"
        open={!sidebarCollapsed}
        sx={{
          width: sidebarCollapsed ? 0 : 280,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: 280,
            position: 'relative',
            borderLeft: 1,
            borderColor: 'divider',
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
          <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Typography variant="h6">聊天记录</Typography>
            <IconButton onClick={() => setSidebarCollapsed(!sidebarCollapsed)} size="small">
              <ChevronRight />
            </IconButton>
          </Box>

          <List sx={{ flex: 1, overflowY: 'auto', p: 0 }}>
            {conversations.length === 0 ? (
              <Box sx={{ p: 2, textAlign: 'center', color: 'text.secondary' }}>
                <Typography variant="body2">暂无聊天记录</Typography>
              </Box>
            ) : (
              conversations.map((conv) => (
                <ListItemButton
                  key={conv.id}
                  selected={conv.id === currentConversationId}
                  onClick={() => setCurrentConversationId(conv.id)}
                  onContextMenu={(e) => handleContextMenu(e, conv.id)}
                  sx={{ borderBottom: 1, borderColor: 'divider' }}
                >
                  <ListItemText
                    primary={conv.title || '新对话'}
                    secondary={formatDate(conv.updated_at)}
                    primaryTypographyProps={{
                      noWrap: true,
                      variant: 'body2',
                    }}
                    secondaryTypographyProps={{
                      variant: 'caption',
                    }}
                  />
                </ListItemButton>
              ))
            )}
          </List>
        </Box>
      </Drawer>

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
          <Delete fontSize="small" sx={{ mr: 1 }} />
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
            确定要删除这个会话吗？此操作无法撤销。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDelete}>取消</Button>
          <Button onClick={handleConfirmDelete} color="error" variant="contained">
            删除
          </Button>
        </DialogActions>
      </Dialog>

      {sidebarCollapsed && (
        <IconButton
          onClick={() => setSidebarCollapsed(false)}
          sx={{
            position: 'absolute',
            right: 0,
            top: '50%',
            transform: 'translateY(-50%)',
            bgcolor: 'background.paper',
            border: 1,
            borderColor: 'divider',
            '&:hover': {
              bgcolor: 'action.hover',
            },
          }}
        >
          <ChevronLeft />
        </IconButton>
      )}

      <style>{`
        @keyframes blink {
          0%, 50% { opacity: 1; }
          51%, 100% { opacity: 0; }
        }
      `}</style>
    </Box>
  );
}
