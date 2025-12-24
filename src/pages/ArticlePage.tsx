import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Button,
  Divider,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  TextField,
  Typography,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Select,
  FormControl,
  InputLabel,
  CircularProgress,
  Tooltip,
} from '@mui/material';
import {
  Add,
  Save,
  Delete,
  InfoOutlined,
  ChatBubbleOutline,
  DescriptionOutlined,
} from '@mui/icons-material';
import { articleClient, templateClient, aiConfig } from '@/ui_system/modules/persistence_client';
import type { Article, Annotation, Template, Provider } from '@/ui_system/modules/persistence_client';
import { getModels, sendDirectMessage } from '@/ui_system/modules/request_client/chat';
import { navigateTo } from '@/ui_system/modules/router_module';
import { useNotification } from '@/ui_system/modules/notification_module';

interface TextSelection {
  text: string;
  start: number;
  end: number;
}

const DEFAULT_SYSTEM_PROMPT = '你是一名文章批注助手。请结合提供的文章全文和用户选中的片段，回答用户的问题，并给出简明批注。';

export function ArticlePage() {
  const { toast, confirm } = useNotification();
  const [articles, setArticles] = useState<Article[]>([]);
  const [currentArticleId, setCurrentArticleId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [annotations, setAnnotations] = useState<Annotation[]>([]);

  const [templates, setTemplates] = useState<Template[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState('');

  const [contextMenu, setContextMenu] = useState<{
    mouseX: number;
    mouseY: number;
    selection: TextSelection;
  } | null>(null);
  const [questionDialogOpen, setQuestionDialogOpen] = useState(false);
  const [questionText, setQuestionText] = useState('');
  const [dialogTemplateId, setDialogTemplateId] = useState<number | null>(null);
  const [activeSelection, setActiveSelection] = useState<TextSelection | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [loadingArticle, setLoadingArticle] = useState(false);
  const [detailAnnotation, setDetailAnnotation] = useState<Annotation | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newDialogOpen, setNewDialogOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');

  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadArticles();
    loadTemplates();
    loadProviders();
  }, []);

  useEffect(() => {
    if (selectedProviderId) {
      loadModels(selectedProviderId);
    }
  }, [selectedProviderId]);

  useEffect(() => {
    if (articles.length > 0 && currentArticleId === null) {
      selectArticle(articles[0].id);
    }
  }, [articles]);

  async function loadArticles() {
    try {
      const list = await articleClient.getArticles();
      setArticles(list);
    } catch (error) {
      console.error('Failed to load articles:', error);
    }
  }

  async function loadTemplates() {
    try {
      const list = await templateClient.getTemplates();
      setTemplates(list);
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  }

  async function loadProviders() {
    try {
      const list = await aiConfig.getProviders();
      setProviders(list);
      if (list.length > 0 && !selectedProviderId) {
        setSelectedProviderId(list[0].id!);
      }
    } catch (error) {
      console.error('Failed to load providers:', error);
    }
  }

  async function loadModels(providerId: number) {
    try {
      const list = await getModels(providerId);
      setModels(list);
      if (list.length > 0) {
        setSelectedModel(list[0]);
      }
    } catch (error) {
      console.error('Failed to load models:', error);
    }
  }

  async function selectArticle(id: number) {
    setLoadingArticle(true);
    try {
      const article = await articleClient.getArticle(id);
      setCurrentArticleId(article.id);
      setTitle(article.title);
      setContent(article.content);
      setIsEditing(false);
      await loadAnnotations(article.id!);
    } catch (error) {
      console.error('Failed to load article:', error);
    } finally {
      setLoadingArticle(false);
    }
  }

  async function loadAnnotations(articleId: number) {
    try {
      const list = await articleClient.getAnnotations(articleId);
      setAnnotations(list);
    } catch (error) {
      console.error('Failed to load annotations:', error);
    }
  }

  async function handleSaveArticle() {
    const safeTitle = title.trim() || '未命名文章';
    try {
      if (currentArticleId) {
        await articleClient.updateArticle(currentArticleId, { title: safeTitle, content });
      } else {
        const id = await articleClient.createArticle({ title: safeTitle, content });
        setCurrentArticleId(id);
      }
      await loadArticles();
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save article:', error);
      toast.error('保存文章失败');
    }
  }

  function handleOpenNewDialog() {
    setNewTitle('');
    setNewContent('');
    setNewDialogOpen(true);
  }

  function handleCloseNewDialog() {
    setNewDialogOpen(false);
  }

  async function handleCreateArticle() {
    const safeTitle = newTitle.trim() || '未命名文章';
    try {
      const id = await articleClient.createArticle({ title: safeTitle, content: newContent });
      setCurrentArticleId(id);
      setTitle(safeTitle);
      setContent(newContent);
      setAnnotations([]);
      setIsEditing(false);
      setNewDialogOpen(false);
      await loadArticles();
    } catch (error) {
      console.error('Failed to create article:', error);
      toast.error('创建文章失败');
    }
  }

  async function handleDeleteArticle(id: number) {
    if (!(await confirm('确定删除这篇文章及其批注吗？'))) return;
    try {
      await articleClient.deleteArticle(id);
      setCurrentArticleId(null);
      setTitle('');
      setContent('');
      setAnnotations([]);
      await loadArticles();
    } catch (error) {
      console.error('Failed to delete article:', error);
      toast.error('删除失败');
    }
  }

  function getSelectionFromPreview(_event: React.MouseEvent<HTMLDivElement>): TextSelection | null {
    if (!previewRef.current) return null;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;
    const range = sel.getRangeAt(0);
    if (!previewRef.current.contains(range.commonAncestorContainer)) return null;

    const walker = document.createTreeWalker(previewRef.current, NodeFilter.SHOW_TEXT);
    let cumulative = 0;
    let start = -1;
    let end = -1;
    let node: Node | null;

    while ((node = walker.nextNode())) {
      const len = node.textContent?.length || 0;
      if (node === range.startContainer) {
        start = cumulative + range.startOffset;
      }
      if (node === range.endContainer) {
        end = cumulative + range.endOffset;
      }
      cumulative += len;
    }

    if (start < 0 || end < 0 || start === end) return null;
    const s = Math.min(start, end);
    const e = Math.max(start, end);
    const text = content.slice(s, e);
    if (!text.trim()) return null;

    return { text, start: s, end: e };
  }

  function handlePreviewContextMenu(event: React.MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    const selection = getSelectionFromPreview(event);
    if (!selection) return;

    setActiveSelection(selection);
    setContextMenu({
      mouseX: event.clientX,
      mouseY: event.clientY,
      selection,
    });
  }

  function openQuestionDialog(templateId: number | null) {
    if (!contextMenu) return;
    setDialogTemplateId(templateId);
    setQuestionText(contextMenu.selection.text);
    setQuestionDialogOpen(true);
    setContextMenu(null);
  }

  function closeQuestionDialog() {
    setQuestionDialogOpen(false);
    setQuestionText('');
    setDialogTemplateId(null);
  }

  async function ensureArticlePersisted(): Promise<number | null> {
    const safeTitle = title.trim() || '未命名文章';
    try {
      if (currentArticleId) {
        await articleClient.updateArticle(currentArticleId, { title: safeTitle, content });
        return currentArticleId;
      }
      const id = await articleClient.createArticle({ title: safeTitle, content });
      setCurrentArticleId(id);
      await loadArticles();
      return id;
    } catch (error) {
      console.error('Failed to persist article:', error);
      toast.error('请先保存文章后再提问');
      return null;
    }
  }

  async function handleSendQuestion() {
    if (!activeSelection) {
      toast.warning('未找到选中的文本');
      return;
    }
    if (!selectedProviderId || !selectedModel) {
      toast.warning('请先选择 AI 供应商和模型');
      return;
    }

    const articleId = await ensureArticlePersisted();
    if (!articleId) return;

    setIsSending(true);
    try {
      const template = templates.find(t => t.id === dialogTemplateId);
      const systemPrompt = template?.content || DEFAULT_SYSTEM_PROMPT;
      const askText = questionText.trim() || activeSelection.text;

      const userMessage = `文章全文：\n${content}\n\n重点片段：\n${activeSelection.text}\n\n问题：\n${askText}`;

      const answer = await sendDirectMessage(
        selectedProviderId,
        selectedModel,
        systemPrompt,
        userMessage,
      );

      await articleClient.createAnnotation({
        article_id: articleId,
        selection_text: activeSelection.text,
        selection_start: activeSelection.start,
        selection_end: activeSelection.end,
        question: askText,
        answer,
      });

      await loadAnnotations(articleId);
      closeQuestionDialog();
    } catch (error) {
      console.error('Failed to ask AI:', error);
      toast.error('提问失败，请重试');
    } finally {
      setIsSending(false);
    }
  }

  async function handleDeleteAnnotation(id: number) {
    try {
      await articleClient.deleteAnnotation(id);
      if (currentArticleId) {
        await loadAnnotations(currentArticleId);
      }
    } catch (error) {
      console.error('Failed to delete annotation:', error);
      toast.error('删除批注失败');
    }
  }

  const renderedContent = useMemo(() => {
    if (!content) {
      return <Typography color="text.secondary">暂无内容</Typography>;
    }

    if (annotations.length === 0) {
      return (
        <Typography component="div" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {content}
        </Typography>
      );
    }

    const colors = [
      'rgba(255, 214, 102, 0.4)', // yellow
      'rgba(102, 178, 255, 0.35)', // blue
      'rgba(144, 238, 144, 0.35)', // green
      'rgba(255, 153, 204, 0.35)', // pink
    ];

    const annWithIndex = annotations.map((ann, idx) => ({ ...ann, __idx: idx }));
    const clamp = (v: number) => Math.max(0, Math.min(content.length, v));

    // 构建边界点，保证重叠时分段正确
    const boundaries = new Set<number>([0, content.length]);
    annWithIndex.forEach((a) => {
      boundaries.add(clamp(a.selection_start));
      boundaries.add(clamp(a.selection_end));
    });
    const points = Array.from(boundaries).sort((a, b) => a - b);

    const parts: React.ReactNode[] = [];

    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i];
      const end = points[i + 1];
      if (start === end) continue;

      const segmentText = content.slice(start, end);
      const covering = annWithIndex.filter(
        (a) => start < clamp(a.selection_end) && end > clamp(a.selection_start)
      );

      if (covering.length === 0) {
        parts.push(
          <span key={`plain-${start}-${end}`}>{segmentText}</span>
        );
        continue;
      }

      const shadows = covering
        .map((c, idx) => `0 0 0 ${1 + idx}px ${colors[c.__idx % colors.length]}`)
        .join(', ');

      const baseColor = colors[covering[0].__idx % colors.length];

      parts.push(
        <Box
          key={`seg-${start}-${end}`}
          component="span"
          sx={{
            backgroundColor: baseColor,
            borderRadius: '4px',
            padding: '0 2px',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            boxShadow: shadows || 'none',
          }}
        >
          <span>{segmentText || '(空白)'}</span>
          <Box sx={{ display: 'inline-flex', gap: 0.25, ml: 0.25 }}>
            {covering.map((c) => (
              <Tooltip key={`btn-${start}-${c.id || c.__idx}`} title="查看批注">
                <IconButton
                  size="small"
                  onClick={() => setDetailAnnotation(c)}
                  sx={{ p: 0.25 }}
                >
                  <InfoOutlined
                    fontSize="inherit"
                    htmlColor={colors[c.__idx % colors.length].replace('0.35', '1').replace('0.4', '1')}
                  />
                </IconButton>
              </Tooltip>
            ))}
          </Box>
        </Box>
      );
    }

    return (
      <Typography component="div" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
        {parts}
      </Typography>
    );
  }, [content, annotations]);

  return (
    <Box sx={{ display: 'flex', height: '100%', gap: 2, p: 3 }}>
      {/* 文章列表 */}
      <Paper elevation={1} sx={{ width: 280, flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <DescriptionOutlined fontSize="small" />
            文章
          </Typography>
          <IconButton size="small" onClick={handleOpenNewDialog}>
            <Add />
          </IconButton>
        </Box>
        <Divider />
        <List dense sx={{ flex: 1, overflowY: 'auto' }}>
          {articles.length === 0 && (
            <ListItem>
              <ListItemText primary="暂无文章" primaryTypographyProps={{ color: 'text.secondary' }} />
            </ListItem>
          )}
          {articles.map((item) => (
            <ListItem
              key={item.id}
              secondaryAction={
                <IconButton size="small" edge="end" onClick={() => handleDeleteArticle(item.id)}>
                  <Delete fontSize="small" />
                </IconButton>
              }
              disablePadding
            >
              <ListItemButton
                selected={item.id === currentArticleId}
                onClick={() => selectArticle(item.id)}
              >
                <ListItemText
                  primary={item.title}
                  secondary={new Date(item.updated_at * 1000).toLocaleString()}
                  primaryTypographyProps={{ noWrap: true }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Paper>

      {/* 编辑与批注区 */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <Paper elevation={1} sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', gap: 2, mb: 2, alignItems: 'center' }}>
            <TextField
              fullWidth
              label="文章标题"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              disabled={!isEditing && Boolean(currentArticleId)}
            />
            <FormControl sx={{ minWidth: 160 }} size="small">
              <InputLabel>AI 供应商</InputLabel>
              <Select
                value={selectedProviderId || ''}
                label="AI 供应商"
                onChange={(e) => {
                  setSelectedProviderId(e.target.value as number);
                  setSelectedModel('');
                }}
              >
                {providers.map((p) => (
              <MenuItem key={p.id} value={p.id!}>
                {p.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 140 }} size="small">
          <InputLabel>模型</InputLabel>
              <Select
                value={selectedModel}
                label="模型"
                onChange={(e) => setSelectedModel(e.target.value)}
              >
                {models.map((m) => (
                  <MenuItem key={m} value={m}>
                    {m}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <Button
              variant={isEditing ? 'contained' : 'outlined'}
              onClick={() => setIsEditing(!isEditing)}
            >
              {isEditing ? '取消编辑' : '编辑'}
            </Button>
            {isEditing && (
              <Button variant="contained" startIcon={<Save />} onClick={handleSaveArticle}>
                保存
              </Button>
            )}
          </Box>

          {isEditing ? (
            <TextField
              fullWidth
              multiline
              minRows={10}
              maxRows={20}
              label="文章内容"
              value={content}
              inputRef={contentRef}
              onChange={(e) => setContent(e.target.value)}
              placeholder="在这里输入文章内容"
            />
          ) : (
            <Paper
              variant="outlined"
              sx={{ p: 2, minHeight: 120 }}
            >
              <Typography variant="body2" color="text.secondary">
                预览请在下方“批注预览”区域操作，选中内容后右键提问。
              </Typography>
            </Paper>
          )}
        </Paper>

        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'stretch', minHeight: 0 }}>
          <Paper elevation={1} sx={{ flex: 1, p: 2, minWidth: 320, display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" sx={{ mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
              <ChatBubbleOutline fontSize="small" />
              批注预览
            </Typography>
            <Box sx={{ flex: 1, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
              {loadingArticle ? (
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                  <CircularProgress />
                </Box>
              ) : (
                <Box
                  ref={previewRef}
                  onContextMenu={handlePreviewContextMenu}
                  sx={{ cursor: 'text' }}
                >
                  {renderedContent}
                </Box>
              )}
            </Box>
          </Paper>

          <Paper elevation={1} sx={{ width: 360, p: 2, display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <InfoOutlined fontSize="small" />
              批注列表
            </Typography>
            <Divider />
            <Box sx={{ flex: 1, overflowY: 'auto' }}>
              {annotations.length === 0 ? (
                <Typography color="text.secondary">暂无批注</Typography>
              ) : (
                annotations.map((ann) => (
                  <Paper
                    key={ann.id}
                    variant="outlined"
                    sx={{ p: 1.5, mb: 1, borderRadius: 1 }}
                  >
                    <Typography variant="subtitle2" gutterBottom noWrap>
                      {ann.selection_text}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>
                      问：{ann.question}
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>
                      答：{ann.answer}
                    </Typography>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">
                        {new Date(ann.created_at * 1000).toLocaleString()}
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button size="small" onClick={() => setDetailAnnotation(ann)}>查看</Button>
                        <Button size="small" color="error" onClick={() => handleDeleteAnnotation(ann.id)}>删除</Button>
                      </Box>
                    </Box>
                  </Paper>
                ))
              )}
            </Box>
          </Paper>
        </Box>
      </Box>

      {/* 右键菜单 */}
      <Menu
        open={Boolean(contextMenu)}
        onClose={() => setContextMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={
          contextMenu
            ? { top: contextMenu.mouseY, left: contextMenu.mouseX }
            : undefined
        }
      >
        <MenuItem onClick={() => openQuestionDialog(null)}>
          向 AI 提问...
        </MenuItem>
        {templates.length > 0 && <Divider />}
        {templates.slice(0, 6).map((tpl) => (
          <MenuItem key={tpl.id} onClick={() => openQuestionDialog(tpl.id)}>
            使用模板：{tpl.name}
          </MenuItem>
        ))}
        {templates.length > 0 && (
          <MenuItem onClick={() => { setContextMenu(null); navigateTo('/templates'); }}>
            管理模板
          </MenuItem>
        )}
      </Menu>

      {/* 提问对话框 */}
      <Dialog open={questionDialogOpen} onClose={closeQuestionDialog} maxWidth="sm" fullWidth>
        <DialogTitle>向 AI 提问</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField
            multiline
            minRows={3}
            label="问题"
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="请输入你想问 AI 的问题"
          />
          <FormControl fullWidth size="small">
            <InputLabel>提示词模板</InputLabel>
            <Select
              value={dialogTemplateId || ''}
              label="提示词模板"
              onChange={(e) => setDialogTemplateId(e.target.value ? (e.target.value as number) : null)}
              displayEmpty
            >
              <MenuItem value="">
                不使用模板（默认批注提示）
              </MenuItem>
              {templates.map((tpl) => (
                <MenuItem key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeQuestionDialog}>取消</Button>
          <Button
            onClick={handleSendQuestion}
            variant="contained"
            disabled={isSending}
            startIcon={isSending ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            发送
          </Button>
        </DialogActions>
      </Dialog>

      {/* 新建文章弹窗 */}
      <Dialog open={newDialogOpen} onClose={handleCloseNewDialog} maxWidth="sm" fullWidth>
        <DialogTitle>新建文章</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <TextField
            fullWidth
            label="标题"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <TextField
            fullWidth
            multiline
            minRows={6}
            label="内容（可选）"
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="可以先写好内容，后续再编辑"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseNewDialog}>取消</Button>
          <Button onClick={handleCreateArticle} variant="contained">
            创建
          </Button>
        </DialogActions>
      </Dialog>

      {/* 批注详情 */}
      <Dialog open={Boolean(detailAnnotation)} onClose={() => setDetailAnnotation(null)} maxWidth="sm" fullWidth>
        <DialogTitle>批注详情</DialogTitle>
        {detailAnnotation && (
          <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <Typography variant="subtitle2">选中文本</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{detailAnnotation.selection_text}</Typography>
            <Typography variant="subtitle2" sx={{ mt: 1 }}>问题</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{detailAnnotation.question}</Typography>
            <Typography variant="subtitle2" sx={{ mt: 1 }}>回答</Typography>
            <Typography sx={{ whiteSpace: 'pre-wrap' }}>{detailAnnotation.answer}</Typography>
            <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
              {new Date(detailAnnotation.created_at * 1000).toLocaleString()}
            </Typography>
          </DialogContent>
        )}
        <DialogActions>
          <Button onClick={() => setDetailAnnotation(null)}>关闭</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
