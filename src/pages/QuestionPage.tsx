import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Breadcrumbs,
  Link,
  IconButton,
  List,
  ListItem,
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
  Divider,
} from '@mui/material';
import {
  Edit,
  Save,
  Cancel,
  Delete,
  InfoOutlined,
} from '@mui/icons-material';
import { questionBankClient } from '@/ui_system/modules/persistence_client/questionBankClient';
import { templateClient, aiConfig } from '@/ui_system/modules/persistence_client';
import type { Question, QuestionAnnotation, QuestionBank } from '@/ui_system/modules/persistence_client/questionBankTypes';
import type { Template, Provider } from '@/ui_system/modules/persistence_client';
import { getModels, sendDirectMessage } from '@/ui_system/modules/request_client/chat';
import { navigateTo } from '@/ui_system/modules/router_module';
import { MessageContent } from '@/components/chat/MessageContent';

interface TextSelection {
  text: string;
  start: number;
  end: number;
}

const DEFAULT_SYSTEM_PROMPT = '你是一名题目学习助手。请结合提供的题目内容和用户选中的片段，回答用户的问题，帮助理解题目。';

export function QuestionPage() {
  const { questionId } = useParams<{ questionId: string }>();
  const [question, setQuestion] = useState<Question | null>(null);
  const [bank, setBank] = useState<QuestionBank | null>(null);
  const [content, setContent] = useState('');
  const [answer, setAnswer] = useState('');
  const [annotations, setAnnotations] = useState<QuestionAnnotation[]>([]);
  const [isEditingQuestion, setIsEditingQuestion] = useState(false);
  const [isEditingAnswer, setIsEditingAnswer] = useState(false);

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
  const [detailAnnotation, setDetailAnnotation] = useState<QuestionAnnotation | null>(null);

  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    loadTemplates();
    loadProviders();
  }, []);

  useEffect(() => {
    if (selectedProviderId) {
      loadModels(selectedProviderId);
    }
  }, [selectedProviderId]);

  useEffect(() => {
    if (questionId) {
      loadQuestion(parseInt(questionId));
      loadAnnotations(parseInt(questionId));
    }
  }, [questionId]);

  async function loadQuestion(id: number) {
    try {
      const data = await questionBankClient.getQuestion(id);
      setQuestion(data);

      // 直接使用 content，不做拼接
      let questionContent = data.content;
      let answerContent = '';

      // 从 metadata 提取答案
      if (data.metadata) {
        try {
          const meta = JSON.parse(data.metadata);
          if (meta.answer) {
            answerContent = meta.answer;
          }
        } catch (e) {
          console.error('解析 metadata 失败:', e);
        }
      }

      setContent(questionContent);
      setAnswer(answerContent);

      // 加载题库信息
      const bankData = await questionBankClient.getQuestionBank(data.bank_id);
      setBank(bankData);
    } catch (error) {
      console.error('加载题目失败:', error);
      alert('加载题目失败');
    }
  }

  async function loadAnnotations(id: number) {
    try {
      const list = await questionBankClient.getQuestionAnnotations(id);
      setAnnotations(list.map((a, idx) => ({ ...a, __idx: idx } as any)));
    } catch (error) {
      console.error('加载批注失败:', error);
    }
  }

  async function loadTemplates() {
    try {
      const list = await templateClient.getTemplates();
      setTemplates(list);
    } catch (error) {
      console.error('加载模板失败:', error);
    }
  }

  async function loadProviders() {
    try {
      const list = await aiConfig.getProviders();
      setProviders(list);
      if (list.length > 0 && !selectedProviderId) {
        setSelectedProviderId(list[0].id);
      }
    } catch (error) {
      console.error('加载供应商失败:', error);
    }
  }

  async function loadModels(providerId: number) {
    try {
      const list = await getModels(providerId);
      setModels(list);
      if (list.length > 0 && !selectedModel) {
        setSelectedModel(list[0]);
      }
    } catch (error) {
      console.error('加载模型失败:', error);
    }
  }

  async function handleSaveQuestion() {
    if (!question) return;

    try {
      await questionBankClient.updateQuestion(question.id, { content });
      setIsEditingQuestion(false);
      await loadQuestion(question.id);
      alert('题目保存成功');
    } catch (error) {
      console.error('保存题目失败:', error);
      alert('保存题目失败');
    }
  }

  function handleCancelEditQuestion() {
    if (question) {
      loadQuestion(question.id);
    }
    setIsEditingQuestion(false);
  }

  async function handleSaveAnswer() {
    if (!question) return;

    try {
      // 更新 metadata，把 answer 存进去
      let metadata = {};
      if (question.metadata) {
        try {
          metadata = JSON.parse(question.metadata);
        } catch (e) {
          console.error('解析 metadata 失败:', e);
        }
      }

      metadata = { ...metadata, answer };

      await questionBankClient.updateQuestion(question.id, {
        metadata: JSON.stringify(metadata)
      });
      setIsEditingAnswer(false);
      await loadQuestion(question.id);
      alert('答案保存成功');
    } catch (error) {
      console.error('保存答案失败:', error);
      alert('保存答案失败');
    }
  }

  function handleCancelEditAnswer() {
    if (question) {
      loadQuestion(question.id);
    }
    setIsEditingAnswer(false);
  }

  // 文本选择逻辑
  function getSelectionFromPreview(event: React.MouseEvent<HTMLDivElement>): TextSelection | null {
    if (!previewRef.current) return null;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;

    const range = sel.getRangeAt(0);
    if (!previewRef.current.contains(range.commonAncestorContainer)) return null;

    const walker = document.createTreeWalker(
      previewRef.current,
      NodeFilter.SHOW_TEXT
    );

    let cumulative = 0;
    let start = -1, end = -1;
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
      if (start !== -1 && end !== -1) break;
    }

    if (start === -1 || end === -1) return null;
    return { text: content.slice(start, end), start, end };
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
    setDialogTemplateId(templateId);
    setQuestionDialogOpen(true);
    setContextMenu(null);
  }

  async function handleSendQuestion() {
    if (!question || !activeSelection || !questionText.trim()) {
      alert('请输入问题');
      return;
    }

    if (!selectedProviderId || !selectedModel) {
      alert('请选择AI供应商和模型');
      return;
    }

    setIsSending(true);

    try {
      const template = templates.find(t => t.id === dialogTemplateId);
      const systemPrompt = template?.content || DEFAULT_SYSTEM_PROMPT;

      const userMessage = `题目内容：\n${content}\n\n重点片段：\n${activeSelection.text}\n\n问题：\n${questionText}`;

      const answer = await sendDirectMessage(
        selectedProviderId,
        selectedModel,
        systemPrompt,
        userMessage
      );

      await questionBankClient.createQuestionAnnotation({
        question_id: question.id,
        selection_text: activeSelection.text,
        selection_start: activeSelection.start,
        selection_end: activeSelection.end,
        question: questionText,
        answer,
      });

      await loadAnnotations(question.id);
      setQuestionDialogOpen(false);
      setQuestionText('');
      setDialogTemplateId(null);
      setActiveSelection(null);
    } catch (error) {
      console.error('发送失败:', error);
      alert(`发送失败: ${error}`);
    } finally {
      setIsSending(false);
    }
  }

  async function handleDeleteAnnotation(annotation: QuestionAnnotation) {
    if (!confirm('确定删除此批注吗？')) return;

    try {
      await questionBankClient.deleteQuestionAnnotation(annotation.id);
      await loadAnnotations(question!.id);
      setDetailAnnotation(null);
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  }

  // 批注可视化渲染
  const colors = ['rgba(255, 235, 59, 0.3)', 'rgba(76, 175, 80, 0.3)', 'rgba(33, 150, 243, 0.3)', 'rgba(233, 30, 99, 0.3)'];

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

    const boundaries = new Set<number>([0, content.length]);
    annotations.forEach((ann) => {
      boundaries.add(ann.selection_start);
      boundaries.add(ann.selection_end);
    });
    const points = Array.from(boundaries).sort((a, b) => a - b);

    const parts: React.ReactNode[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i];
      const end = points[i + 1];
      const segmentText = content.slice(start, end);

      const covering = annotations.filter(
        (a) => start < a.selection_end && end > a.selection_start
      );

      if (covering.length === 0) {
        parts.push(<span key={i}>{segmentText}</span>);
      } else {
        const shadows = covering
          .map((c, idx) => `0 0 0 ${1 + idx}px ${colors[(c as any).__idx % colors.length]}`)
          .join(', ');

        parts.push(
          <Box
            component="span"
            key={i}
            sx={{
              backgroundColor: colors[(covering[0] as any).__idx % colors.length],
              boxShadow: shadows,
              borderRadius: '4px',
              position: 'relative',
              cursor: 'pointer',
            }}
          >
            <span>{segmentText}</span>
            {covering.map((c) => (
              <IconButton
                key={c.id}
                size="small"
                onClick={() => setDetailAnnotation(c)}
                sx={{ ml: 0.5, verticalAlign: 'middle' }}
              >
                <InfoOutlined fontSize="small" />
              </IconButton>
            ))}
          </Box>
        );
      }
    }

    return <div>{parts}</div>;
  }, [content, annotations]);

  if (!question || !bank) {
    return (
      <Box sx={{ p: 3 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* 头部 */}
      <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Breadcrumbs sx={{ mb: 2 }}>
          <Link underline="hover" color="inherit" sx={{ cursor: 'pointer' }} onClick={() => navigateTo('/question-banks')}>
            题库管理
          </Link>
          <Link underline="hover" color="inherit" sx={{ cursor: 'pointer' }} onClick={() => navigateTo(`/question-banks/${bank.id}`)}>
            {bank.title}
          </Link>
          <Typography color="text.primary">题目</Typography>
        </Breadcrumbs>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">题目学习</Typography>
        </Box>
      </Box>

      {/* 主内容区 */}
      <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* 左侧：题目和答案（统一滚动） */}
        <Box sx={{ flex: 1, overflow: 'auto', p: 3 }}>
          {/* 题目区域 */}
          <Box sx={{ mb: 4 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">题目</Typography>
              {!isEditingQuestion ? (
                <Button size="small" startIcon={<Edit />} onClick={() => setIsEditingQuestion(true)}>
                  编辑
                </Button>
              ) : (
                <Box>
                  <Button size="small" startIcon={<Save />} onClick={handleSaveQuestion} sx={{ mr: 1 }}>
                    保存
                  </Button>
                  <Button size="small" startIcon={<Cancel />} onClick={handleCancelEditQuestion}>
                    取消
                  </Button>
                </Box>
              )}
            </Box>
            {isEditingQuestion ? (
              <TextField
                fullWidth
                multiline
                value={content}
                onChange={(e) => setContent(e.target.value)}
                inputRef={contentRef}
                sx={{ '& textarea': { fontFamily: 'monospace', fontSize: 14 } }}
              />
            ) : (
              <Paper
                ref={previewRef}
                onContextMenu={handlePreviewContextMenu}
                sx={{ p: 3, userSelect: 'text' }}
              >
                {renderedContent}
              </Paper>
            )}
          </Box>

          {/* 答案区域 */}
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" sx={{ color: 'primary.main' }}>答案与解析</Typography>
              {!isEditingAnswer ? (
                <Button size="small" startIcon={<Edit />} onClick={() => setIsEditingAnswer(true)}>
                  编辑
                </Button>
              ) : (
                <Box>
                  <Button size="small" startIcon={<Save />} onClick={handleSaveAnswer} sx={{ mr: 1 }}>
                    保存
                  </Button>
                  <Button size="small" startIcon={<Cancel />} onClick={handleCancelEditAnswer}>
                    取消
                  </Button>
                </Box>
              )}
            </Box>
            {isEditingAnswer ? (
              <TextField
                fullWidth
                multiline
                rows={8}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                placeholder="输入答案与解析"
                sx={{ '& textarea': { fontFamily: 'monospace', fontSize: 14 } }}
              />
            ) : (
              <Paper sx={{ p: 3, bgcolor: 'background.default' }}>
                {answer ? (
                  <MessageContent content={answer} />
                ) : (
                  <Typography color="text.secondary">暂无答案</Typography>
                )}
              </Paper>
            )}
          </Box>
        </Box>

        {/* 右侧：批注列表 */}
        <Box sx={{ width: 350, borderLeft: '1px solid', borderColor: 'divider', overflow: 'auto' }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" gutterBottom>
              批注 ({annotations.length})
            </Typography>
          </Box>
          <List>
            {annotations.map((ann) => (
              <ListItem key={ann.id} sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
                <ListItemText
                  primary={
                    <Typography variant="body2" sx={{ fontWeight: 'bold', mb: 1 }}>
                      "{ann.selection_text}"
                    </Typography>
                  }
                  secondary={
                    <>
                      <Typography variant="body2" color="text.primary" sx={{ mb: 1 }}>
                        Q: {ann.question}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        A: {ann.answer.substring(0, 100)}...
                      </Typography>
                    </>
                  }
                />
                <IconButton size="small" onClick={() => setDetailAnnotation(ann)}>
                  <InfoOutlined />
                </IconButton>
              </ListItem>
            ))}
          </List>
        </Box>
      </Box>

      {/* 右键菜单 */}
      <Menu
        open={Boolean(contextMenu)}
        onClose={() => setContextMenu(null)}
        anchorReference="anchorPosition"
        anchorPosition={contextMenu ? { top: contextMenu.mouseY, left: contextMenu.mouseX } : undefined}
      >
        <MenuItem onClick={() => openQuestionDialog(null)}>
          向 AI 提问...
        </MenuItem>
        {templates.map((tpl) => (
          <MenuItem key={tpl.id} onClick={() => openQuestionDialog(tpl.id)}>
            使用模板：{tpl.name}
          </MenuItem>
        ))}
      </Menu>

      {/* 提问对话框 */}
      <Dialog open={questionDialogOpen} onClose={() => setQuestionDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>向 AI 提问</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            选中的文本: "{activeSelection?.text}"
          </Typography>

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>AI 供应商</InputLabel>
            <Select
              value={selectedProviderId || ''}
              onChange={(e) => setSelectedProviderId(Number(e.target.value))}
              label="AI 供应商"
            >
              {providers.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <FormControl fullWidth sx={{ mb: 2 }}>
            <InputLabel>模型</InputLabel>
            <Select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              label="模型"
            >
              {models.map((m) => (
                <MenuItem key={m} value={m}>
                  {m}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <TextField
            fullWidth
            multiline
            rows={4}
            label="你的问题"
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setQuestionDialogOpen(false)}>取消</Button>
          <Button variant="contained" onClick={handleSendQuestion} disabled={isSending}>
            {isSending ? <CircularProgress size={20} /> : '发送'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 批注详情对话框 */}
      <Dialog open={Boolean(detailAnnotation)} onClose={() => setDetailAnnotation(null)} maxWidth="md" fullWidth>
        <DialogTitle>批注详情</DialogTitle>
        <DialogContent>
          {detailAnnotation && (
            <>
              <Typography variant="subtitle2" gutterBottom>
                选中文本:
              </Typography>
              <Paper sx={{ p: 2, mb: 2, bgcolor: 'grey.100' }}>
                <Typography variant="body2">{detailAnnotation.selection_text}</Typography>
              </Paper>

              <Typography variant="subtitle2" gutterBottom>
                问题:
              </Typography>
              <Typography variant="body2" sx={{ mb: 2 }}>
                {detailAnnotation.question}
              </Typography>

              <Typography variant="subtitle2" gutterBottom>
                回答:
              </Typography>
              <Box sx={{ '& > *': { mb: 0 } }}>
                <MessageContent content={detailAnnotation.answer} />
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button color="error" startIcon={<Delete />} onClick={() => detailAnnotation && handleDeleteAnnotation(detailAnnotation)}>
            删除
          </Button>
          <Button onClick={() => setDetailAnnotation(null)}>关闭</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
