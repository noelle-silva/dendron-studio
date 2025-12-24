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
  Divider,
} from '@mui/material';
import {
  Edit,
  Save,
  Cancel,
  Delete,
  InfoOutlined,
  MoreVert,
  Image as ImageIcon,
} from '@mui/icons-material';
import { questionBankClient } from '@/ui_system/modules/persistence_client/questionBankClient';
import { templateClient, aiConfig, imageClient } from '@/ui_system/modules/persistence_client';
import type { Question, QuestionAnnotation, QuestionBank } from '@/ui_system/modules/persistence_client/questionBankTypes';
import type { Template, Provider } from '@/ui_system/modules/persistence_client';
import { getModels, sendDirectMessage } from '@/ui_system/modules/request_client/chat';
import { navigateTo } from '@/ui_system/modules/router_module';
import { MessageContent } from '@/components/chat/MessageContent';
import { useNotification } from '@/ui_system/modules/notification_module';
import { convertFileSrc } from '@tauri-apps/api/core';

interface TextSelection {
  text: string;
  start: number;
  end: number;
}

const DEFAULT_SYSTEM_PROMPT = ''; // 默认为空
const ANSWER_SEPARATOR = '\n\n=== 答案与解析 ===\n\n'; // 题目和答案的分隔符
const OPTIONS_SEPARATOR = '\n\n=== 选项 ===\n\n'; // 题目和选项的分隔符

export function QuestionPage() {
  const { toast } = useNotification();
  const { questionId } = useParams<{ questionId: string }>();
  const [question, setQuestion] = useState<Question | null>(null);
  const [bank, setBank] = useState<QuestionBank | null>(null);
  const [content, setContent] = useState('');
  const [options, setOptions] = useState<string[]>([]);
  const [answer, setAnswer] = useState('');
  const [imagePath, setImagePath] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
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
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [annotationToDelete, setAnnotationToDelete] = useState<QuestionAnnotation | null>(null);
  const [detailMenuAnchor, setDetailMenuAnchor] = useState<null | HTMLElement>(null);

  const contentInputRef = useRef<HTMLTextAreaElement | null>(null);
  const contentPreviewRef = useRef<HTMLDivElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const optionsRef = useRef<HTMLDivElement | null>(null);

  // 合并题目、选项和答案用于批注系统
  const fullContent = useMemo(() => {
    if (options.length > 0) {
      const optionsText = options.join('\n');
      return content + OPTIONS_SEPARATOR + optionsText + ANSWER_SEPARATOR + answer;
    }
    return content + ANSWER_SEPARATOR + answer;
  }, [content, options, answer]);

  // 计算各部分在fullContent中的偏移量
  const optionsOffsetBase = useMemo(() => {
    return content.length + OPTIONS_SEPARATOR.length;
  }, [content]);

  const answerOffsetBase = useMemo(() => {
    if (options.length > 0) {
      const optionsText = options.join('\n');
      return content.length + OPTIONS_SEPARATOR.length + optionsText.length + ANSWER_SEPARATOR.length;
    }
    return content.length + ANSWER_SEPARATOR.length;
  }, [content, options]);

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
      let imagePathValue: string | null = null;
      let optionsValue: string[] = [];

      // 从 metadata 提取答案、选项和图片
      if (data.metadata) {
        try {
          const meta = JSON.parse(data.metadata);
          if (meta.answer) {
            answerContent = meta.answer;
          }

          // 提取图片路径
          if (meta.image) {
            imagePathValue = meta.image;
          }

          // 提取选项（不再拼接到题目中）
          if (meta.type === 'choice' && meta.options && Array.isArray(meta.options)) {
            optionsValue = meta.options;
          }
        } catch (e) {
          console.error('解析 metadata 失败:', e);
        }
      }

      setContent(questionContent);
      setOptions(optionsValue);
      setAnswer(answerContent);
      setImagePath(imagePathValue);

      // 加载图片显示 URL
      if (imagePathValue) {
        try {
          const fullPath = await imageClient.getImagePath(imagePathValue);
          const url = convertFileSrc(fullPath);
          setImageUrl(url);
        } catch (error) {
          console.error('加载图片失败:', error);
          setImageUrl(null);
        }
      } else {
        setImageUrl(null);
      }

      // 加载题库信息
      const bankData = await questionBankClient.getQuestionBank(data.bank_id);
      setBank(bankData);
    } catch (error) {
      console.error('加载题目失败:', error);
      toast.error('加载题目失败');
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
      // 更新 metadata，把图片路径、选项和答案都存进去
      let metadata = {};
      if (question.metadata) {
        try {
          metadata = JSON.parse(question.metadata);
        } catch (e) {
          console.error('解析 metadata 失败:', e);
        }
      }

      // 同时保存图片、选项和答案
      metadata = { ...metadata, image: imagePath, options, answer };

      await questionBankClient.updateQuestion(question.id, {
        content,
        metadata: JSON.stringify(metadata)
      });
      setIsEditingQuestion(false);
      setIsEditingAnswer(false);
      await loadQuestion(question.id);
      toast.success('保存成功');
    } catch (error) {
      console.error('保存失败:', error);
      toast.error('保存失败');
    }
  }

  async function handleUploadImage() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;

      try {
        // 读取文件为 base64
        const reader = new FileReader();
        reader.onload = async (event) => {
          const base64String = event.target?.result as string;
          // 移除 data:image/xxx;base64, 前缀
          const base64Data = base64String.split(',')[1];

          // 获取文件扩展名
          const extension = file.name.split('.').pop() || 'png';

          // 上传到后端
          const path = await questionBankClient.uploadQuestionImage(base64Data, extension);
          setImagePath(path);

          // 加载图片显示 URL
          const fullPath = await imageClient.getImagePath(path);
          const url = convertFileSrc(fullPath);
          setImageUrl(url);

          toast.success('图片上传成功');
        };
        reader.readAsDataURL(file);
      } catch (error) {
        console.error('上传图片失败:', error);
        toast.error('上传图片失败');
      }
    };
    input.click();
  }

  function handleRemoveImage() {
    setImagePath(null);
    setImageUrl(null);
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
      toast.success('答案保存成功');
    } catch (error) {
      console.error('保存答案失败:', error);
      toast.error('保存答案失败');
    }
  }

  function handleCancelEditAnswer() {
    if (question) {
      loadQuestion(question.id);
    }
    setIsEditingAnswer(false);
  }

  // 文本选择逻辑 - 支持题目和答案两个独立组件
  function getSelectionFromPreview(event: React.MouseEvent<HTMLDivElement>): TextSelection | null {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null;

    const range = sel.getRangeAt(0);

    // 判断选择在题目部分、选项部分还是答案部分
    let container: HTMLElement | null = null;
    let offsetBase = 0;
    let sourceText = '';

    if (contentPreviewRef.current?.contains(range.commonAncestorContainer)) {
      // 选择在题目部分
      container = contentPreviewRef.current;
      offsetBase = 0;
      sourceText = content;
    } else if (optionsRef.current?.contains(range.commonAncestorContainer)) {
      // 选择在选项部分
      container = optionsRef.current;
      offsetBase = optionsOffsetBase;
      sourceText = options.join('\n');
    } else if (previewRef.current?.contains(range.commonAncestorContainer)) {
      // 选择在答案部分
      container = previewRef.current;
      offsetBase = answerOffsetBase;
      sourceText = answer;
    } else {
      return null;
    }

    const walker = document.createTreeWalker(
      container,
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

    // 返回的偏移量是相对于 fullContent 的，所以需要加上 offsetBase
    return {
      text: sourceText.slice(start, end),
      start: start + offsetBase,
      end: end + offsetBase
    };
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
    if (templateId !== null) {
      // 使用模板直接发送，不打开对话框
      handleSendWithTemplate(templateId);
    } else {
      // 打开对话框让用户自定义提问
      setDialogTemplateId(null);
      setQuestionDialogOpen(true);
    }
    setContextMenu(null);
  }

  async function handleSendWithTemplate(templateId: number) {
    if (!question || !activeSelection) return;

    if (!selectedProviderId || !selectedModel) {
      toast.warning('请选择AI供应商和模型');
      return;
    }

    const template = templates.find(t => t.id === templateId);
    if (!template) return;

    // 异步处理，不阻塞UI
    (async () => {
      try {
        const systemPrompt = template.content;
        const userQuestion = activeSelection.text; // 使用选中的文本作为问题
        const userMessage = `完整内容：\n${fullContent}\n\n选中片段：\n${activeSelection.text}`;

        const answerText = await sendDirectMessage(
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
          question: userQuestion,
          answer: answerText,
        });

        await loadAnnotations(question.id);
      } catch (error) {
        console.error('发送失败:', error);
        toast.error(`发送失败: ${error}`);
      }
    })();
  }

  async function handleSendQuestion() {
    if (!question || !activeSelection || !questionText.trim()) {
      toast.warning('请输入问题');
      return;
    }

    if (!selectedProviderId || !selectedModel) {
      toast.warning('请选择AI供应商和模型');
      return;
    }

    // 立即关闭窗口，异步处理
    setQuestionDialogOpen(false);
    setIsSending(false);
    const currentQuestion = questionText;
    const currentSelection = activeSelection;
    const currentDialogTemplateId = dialogTemplateId;

    // 清空输入
    setQuestionText('');
    setDialogTemplateId(null);
    setActiveSelection(null);

    // 异步处理
    (async () => {
      try {
        const template = templates.find(t => t.id === currentDialogTemplateId);
        const systemPrompt = template?.content || DEFAULT_SYSTEM_PROMPT;

        const userMessage = `完整内容：\n${fullContent}\n\n选中片段：\n${currentSelection.text}\n\n问题：\n${currentQuestion}`;

        const answerText = await sendDirectMessage(
          selectedProviderId,
          selectedModel,
          systemPrompt,
          userMessage
        );

        await questionBankClient.createQuestionAnnotation({
          question_id: question.id,
          selection_text: currentSelection.text,
          selection_start: currentSelection.start,
          selection_end: currentSelection.end,
          question: currentQuestion,
          answer: answerText,
        });

        await loadAnnotations(question.id);
      } catch (error) {
        console.error('发送失败:', error);
        toast.error(`发送失败: ${error}`);
      }
    })();
  }

  async function handleDeleteAnnotation(annotation: QuestionAnnotation) {
    try {
      await questionBankClient.deleteQuestionAnnotation(annotation.id);
      await loadAnnotations(question!.id);
      setDetailAnnotation(null);
      setDeleteConfirmOpen(false);
      setAnnotationToDelete(null);
    } catch (error) {
      console.error('删除失败:', error);
      toast.error('删除失败');
    }
  }

  function openDeleteConfirm(annotation: QuestionAnnotation) {
    setAnnotationToDelete(annotation);
    setDeleteConfirmOpen(true);
    setDetailMenuAnchor(null);
  }

  // 批注可视化渲染 - 分别渲染题目和答案的批注
  const colors = ['rgba(255, 235, 59, 0.3)', 'rgba(76, 175, 80, 0.3)', 'rgba(33, 150, 243, 0.3)', 'rgba(233, 30, 99, 0.3)'];

  // 渲染题目内容（包含题目的批注）
  const renderedContent = useMemo(() => {
    if (!content) {
      return <Typography color="text.secondary">暂无内容</Typography>;
    }

    // 筛选题目部分的批注（偏移量 < content.length）
    const contentAnnotations = annotations.filter(
      (ann) => ann.selection_start < content.length
    );

    if (contentAnnotations.length === 0) {
      return (
        <Typography component="div" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {content}
        </Typography>
      );
    }

    const boundaries = new Set<number>([0, content.length]);
    contentAnnotations.forEach((ann) => {
      boundaries.add(ann.selection_start);
      boundaries.add(Math.min(ann.selection_end, content.length));
    });
    const points = Array.from(boundaries).sort((a, b) => a - b);

    const parts: React.ReactNode[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i];
      const end = points[i + 1];
      const segmentText = content.slice(start, end);

      const covering = contentAnnotations.filter(
        (a) => start < Math.min(a.selection_end, content.length) && end > a.selection_start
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

    return <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{parts}</div>;
  }, [content, annotations]);

  // 渲染答案内容（包含答案的批注）
  const renderedAnswer = useMemo(() => {
    if (!answer) {
      return <Typography color="text.secondary">暂无答案</Typography>;
    }

    // 筛选答案部分的批注（偏移量 >= answerOffsetBase）
    const answerAnnotations = annotations.filter(
      (ann) => ann.selection_start >= answerOffsetBase
    );

    if (answerAnnotations.length === 0) {
      return (
        <Typography component="div" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {answer}
        </Typography>
      );
    }

    const boundaries = new Set<number>([0, answer.length]);
    answerAnnotations.forEach((ann) => {
      // 将批注偏移量转换为相对于 answer 的偏移量
      const relStart = ann.selection_start - answerOffsetBase;
      const relEnd = ann.selection_end - answerOffsetBase;
      if (relStart >= 0 && relStart < answer.length) {
        boundaries.add(relStart);
      }
      if (relEnd >= 0 && relEnd <= answer.length) {
        boundaries.add(relEnd);
      }
    });
    const points = Array.from(boundaries).sort((a, b) => a - b);

    const parts: React.ReactNode[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i];
      const end = points[i + 1];
      const segmentText = answer.slice(start, end);

      const covering = answerAnnotations.filter((a) => {
        const relStart = a.selection_start - answerOffsetBase;
        const relEnd = a.selection_end - answerOffsetBase;
        return start < relEnd && end > relStart;
      });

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

    return <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{parts}</div>;
  }, [answer, annotations, answerOffsetBase]);

  // 渲染选项内容（包含选项的批注）
  const renderedOptions = useMemo(() => {
    if (options.length === 0) {
      return null;
    }

    const optionsText = options.join('\n');

    // 筛选选项部分的批注（optionsOffsetBase <= ann.selection_start < answerOffsetBase）
    const optionsAnnotations = annotations.filter(
      (ann) => ann.selection_start >= optionsOffsetBase && ann.selection_start < answerOffsetBase
    );

    if (optionsAnnotations.length === 0) {
      return options.map((option, index) => (
        <Typography key={index} sx={{ mb: 0.5 }}>
          {option}
        </Typography>
      ));
    }

    const boundaries = new Set<number>([0, optionsText.length]);
    optionsAnnotations.forEach((ann) => {
      // 将批注偏移量转换为相对于 optionsText 的偏移量
      const relStart = ann.selection_start - optionsOffsetBase;
      const relEnd = ann.selection_end - optionsOffsetBase;
      if (relStart >= 0 && relStart < optionsText.length) {
        boundaries.add(relStart);
      }
      if (relEnd >= 0 && relEnd <= optionsText.length) {
        boundaries.add(relEnd);
      }
    });
    const points = Array.from(boundaries).sort((a, b) => a - b);

    const parts: React.ReactNode[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const start = points[i];
      const end = points[i + 1];
      const segmentText = optionsText.slice(start, end);

      const covering = optionsAnnotations.filter((a) => {
        const relStart = a.selection_start - optionsOffsetBase;
        const relEnd = a.selection_end - optionsOffsetBase;
        return start < relEnd && end > relStart;
      });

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

    return <div style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{parts}</div>;
  }, [options, annotations, optionsOffsetBase, answerOffsetBase]);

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
        {/* 左侧：题目和答案（统一滚动，统一右键菜单） */}
        <Box sx={{ flex: 1, overflow: 'auto', p: 3 }}>
          {/* 统一编辑按钮 */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6">题目与答案</Typography>
            {!isEditingQuestion && !isEditingAnswer ? (
              <Button size="small" startIcon={<Edit />} onClick={() => {
                setIsEditingQuestion(true);
                setIsEditingAnswer(true);
              }}>
                编辑
              </Button>
            ) : (
              <Box>
                <Button size="small" startIcon={<Save />} onClick={handleSaveQuestion} sx={{ mr: 1 }}>
                  保存
                </Button>
                <Button size="small" startIcon={<Cancel />} onClick={() => {
                  handleCancelEditQuestion();
                  handleCancelEditAnswer();
                }}>
                  取消
                </Button>
              </Box>
            )}
          </Box>

          {/* 编辑模式：分别显示题目和答案编辑框 */}
          {(isEditingQuestion || isEditingAnswer) ? (
            <Box>
              <Box sx={{ mb: 4 }}>
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>题干：</Typography>
                <TextField
                  fullWidth
                  multiline
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  inputRef={contentInputRef}
                  sx={{ '& textarea': { fontFamily: 'monospace', fontSize: 14 } }}
                />
              </Box>

              {/* 选项编辑（如果有选项） */}
              {options.length > 0 && (
                <Box sx={{ mb: 4 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>选项：</Typography>
                  {options.map((option, index) => (
                    <TextField
                      key={index}
                      fullWidth
                      value={option}
                      onChange={(e) => {
                        const newOptions = [...options];
                        newOptions[index] = e.target.value;
                        setOptions(newOptions);
                      }}
                      sx={{ mb: 1, '& input': { fontFamily: 'monospace', fontSize: 14 } }}
                    />
                  ))}
                </Box>
              )}

              {/* 图片上传和显示 */}
              <Box sx={{ mb: 4 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 'bold' }}>题目图片：</Typography>
                  <Button
                    size="small"
                    startIcon={<ImageIcon />}
                    onClick={handleUploadImage}
                  >
                    {imagePath ? '更换图片' : '上传图片'}
                  </Button>
                  {imagePath && (
                    <Button
                      size="small"
                      color="error"
                      onClick={handleRemoveImage}
                    >
                      移除图片
                    </Button>
                  )}
                </Box>
                {imageUrl && (
                  <Paper sx={{ p: 2, maxWidth: 600 }}>
                    <img
                      src={imageUrl}
                      alt="题目图片"
                      style={{ maxWidth: '100%', height: 'auto' }}
                    />
                  </Paper>
                )}
              </Box>

              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold', color: 'primary.main' }}>答案与解析：</Typography>
                <TextField
                  fullWidth
                  multiline
                  rows={8}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="输入答案与解析"
                  sx={{ '& textarea': { fontFamily: 'monospace', fontSize: 14 } }}
                />
              </Box>
            </Box>
          ) : (
            /* 预览模式：题目、图片、答案分成三个独立的组件 */
            <Box>
              {/* 题干部分 */}
              <Box sx={{ mb: 2 }}>
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>题干：</Typography>
                <Paper
                  ref={contentPreviewRef}
                  onContextMenu={handlePreviewContextMenu}
                  sx={{ p: 3, userSelect: 'text' }}
                >
                  {renderedContent}
                </Paper>
              </Box>

              {/* 选项部分（如果有） */}
              {options.length > 0 && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>选项：</Typography>
                  <Paper
                    ref={optionsRef}
                    onContextMenu={handlePreviewContextMenu}
                    sx={{ p: 3, userSelect: 'text' }}
                  >
                    {renderedOptions}
                  </Paper>
                </Box>
              )}

              {/* 图片部分（如果有） */}
              {imageUrl && (
                <Box sx={{ mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>题目图片：</Typography>
                  <Paper sx={{ p: 2, maxWidth: 600 }}>
                    <img
                      src={imageUrl}
                      alt="题目图片"
                      style={{ maxWidth: '100%', height: 'auto' }}
                    />
                  </Paper>
                </Box>
              )}

              {/* 答案部分 */}
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold', color: 'primary.main' }}>答案与解析：</Typography>
                <Paper
                  ref={previewRef}
                  onContextMenu={handlePreviewContextMenu}
                  sx={{ p: 3, userSelect: 'text' }}
                >
                  {renderedAnswer}
                </Paper>
              </Box>
            </Box>
          )}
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
              <ListItem
                key={ann.id}
                disablePadding
                sx={{ borderBottom: '1px solid', borderColor: 'divider' }}
              >
                <ListItemButton onClick={() => setDetailAnnotation(ann)}>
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
                </ListItemButton>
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
            <InputLabel>系统提示词模板（可选）</InputLabel>
            <Select
              value={dialogTemplateId || ''}
              onChange={(e) => setDialogTemplateId(e.target.value ? Number(e.target.value) : null)}
              label="系统提示词模板（可选）"
            >
              <MenuItem value="">
                <em>不使用模板</em>
              </MenuItem>
              {templates.map((tpl) => (
                <MenuItem key={tpl.id} value={tpl.id}>
                  {tpl.name}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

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
          <Button variant="contained" onClick={handleSendQuestion}>
            发送
          </Button>
        </DialogActions>
      </Dialog>

      {/* 批注详情对话框 */}
      <Dialog open={Boolean(detailAnnotation)} onClose={() => setDetailAnnotation(null)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          批注详情
          <IconButton
            onClick={(e) => setDetailMenuAnchor(e.currentTarget)}
            size="small"
          >
            <MoreVert />
          </IconButton>
        </DialogTitle>
        <Menu
          anchorEl={detailMenuAnchor}
          open={Boolean(detailMenuAnchor)}
          onClose={() => setDetailMenuAnchor(null)}
        >
          <MenuItem onClick={() => detailAnnotation && openDeleteConfirm(detailAnnotation)} sx={{ color: 'error.main' }}>
            <Delete sx={{ mr: 1 }} fontSize="small" />
            删除批注
          </MenuItem>
        </Menu>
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
          <Button onClick={() => setDetailAnnotation(null)}>关闭</Button>
        </DialogActions>
      </Dialog>

      {/* 删除确认对话框 */}
      <Dialog open={deleteConfirmOpen} onClose={() => setDeleteConfirmOpen(false)}>
        <DialogTitle>确认删除</DialogTitle>
        <DialogContent>
          <Typography>确定要删除此批注吗？此操作无法撤销。</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirmOpen(false)}>取消</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => annotationToDelete && handleDeleteAnnotation(annotationToDelete)}
          >
            删除
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
