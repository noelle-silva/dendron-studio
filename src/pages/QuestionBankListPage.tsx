import { useEffect, useState } from 'react';
import { useQuestionBankNavigation } from '@/hooks/useQuestionBankNavigation';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Divider,
  Menu,
  MenuItem,
} from '@mui/material';
import {
  Add,
  UploadFile,
  MoreVert,
  FolderOpen,
  Info,
  ContentCopy,
} from '@mui/icons-material';
import { questionBankClient } from '@/ui_system/modules/persistence_client/questionBankClient';
import type { QuestionBank } from '@/ui_system/modules/persistence_client/questionBankTypes';
import { navigateTo } from '@/ui_system/modules/router_module';
import { useNotification } from '@/ui_system/modules/notification_module';

// JSON 格式示例
const JSON_FORMAT_EXAMPLE = `[
  {
    "number": 1,
    "original_number": 1,
    "type": "choice",
    "question": "在编码器-解码器（Encoder-Decoder）框架中引入注意力机制的主要作用是什么？",
    "options": [
      "A) 替代编码器，直接生成输出序列中最重要的部分",
      "B) 让解码器能够动态关注输入序列中最重要的部分",
      "C) 减少模型训练所需的计算资源",
      "D) 增加模型深度，提升特征提取能力"
    ],
    "image": null,
    "answer": "答案：B\\n解析：注意力让解码器动态聚焦输入序列中与当前输出相关的关键部分。"
  },
  {
    "number": 2,
    "original_number": 2,
    "type": "judge",
    "question": "Transformer模型完全抛弃了循环神经网络的结构。",
    "options": null,
    "image": null,
    "answer": "答案：正确\\n解析：Transformer使用自注意力机制替代了RNN的序列处理方式。"
  },
  {
    "number": 3,
    "original_number": 3,
    "type": "blank",
    "question": "在深度学习中，_____ 是一种防止过拟合的正则化技术。",
    "options": null,
    "image": null,
    "answer": "答案：Dropout\\n解析：Dropout通过随机丢弃神经元来防止模型过拟合。"
  }
]`;

export function QuestionBankListPage() {
  useQuestionBankNavigation();
  const { toast, confirm } = useNotification();
  const [banks, setBanks] = useState<QuestionBank[]>([]);
  const [newBankDialogOpen, setNewBankDialogOpen] = useState(false);
  const [editBankDialogOpen, setEditBankDialogOpen] = useState(false);
  const [formatDialogOpen, setFormatDialogOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<QuestionBank | null>(null);
  const [bankTitle, setBankTitle] = useState('');
  const [bankDescription, setBankDescription] = useState('');
  const [menuAnchor, setMenuAnchor] = useState<{ element: HTMLElement; bank: QuestionBank } | null>(null);

  useEffect(() => {
    loadBanks();
  }, []);

  async function loadBanks() {
    try {
      const list = await questionBankClient.getQuestionBanks();
      setBanks(list);
    } catch (error) {
      console.error('加载题库失败:', error);
      toast.error('加载题库失败');
    }
  }

  async function handleCreateBank() {
    if (!bankTitle.trim()) {
      toast.warning('请输入题库名称');
      return;
    }

    try {
      await questionBankClient.createQuestionBank({
        title: bankTitle,
        description: bankDescription || null,
      });
      setNewBankDialogOpen(false);
      setBankTitle('');
      setBankDescription('');
      await loadBanks();
    } catch (error) {
      console.error('创建题库失败:', error);
      toast.error('创建题库失败');
    }
  }

  async function handleUpdateBank() {
    if (!editingBank || !bankTitle.trim()) {
      toast.warning('请输入题库名称');
      return;
    }

    try {
      await questionBankClient.updateQuestionBank(editingBank.id, {
        title: bankTitle,
        description: bankDescription || null,
      });
      setEditBankDialogOpen(false);
      setEditingBank(null);
      setBankTitle('');
      setBankDescription('');
      await loadBanks();
    } catch (error) {
      console.error('更新题库失败:', error);
      toast.error('更新题库失败');
    }
  }

  async function handleDeleteBank(bank: QuestionBank) {
    if (!(await confirm(`确定删除题库"${bank.title}"吗？这将删除该题库下的所有题目和批注。`))) {
      return;
    }

    try {
      await questionBankClient.deleteQuestionBank(bank.id);
      await loadBanks();
    } catch (error) {
      console.error('删除题库失败:', error);
      toast.error('删除题库失败');
    }
  }

  async function handleImportJson() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      try {
        const text = await file.text();
        const bankId = await questionBankClient.importFromJson(text);
        toast.success('导入成功！');
        await loadBanks();
        navigateTo(`/question-banks/${bankId}`);
      } catch (error) {
        console.error('导入失败:', error);
        toast.error(`导入失败: ${error}`);
      }
    };
    input.click();
  }

  function openEditDialog(bank: QuestionBank) {
    setEditingBank(bank);
    setBankTitle(bank.title);
    setBankDescription(bank.description || '');
    setEditBankDialogOpen(true);
    setMenuAnchor(null);
  }

  function openMenu(event: React.MouseEvent<HTMLElement>, bank: QuestionBank) {
    event.stopPropagation();
    setMenuAnchor({ element: event.currentTarget, bank });
  }

  function closeMenu() {
    setMenuAnchor(null);
  }

  async function handleCopyFormat() {
    try {
      await navigator.clipboard.writeText(JSON_FORMAT_EXAMPLE);
      toast.success('已复制到剪贴板');
    } catch (error) {
      console.error('复制失败:', error);
      toast.error('复制失败，请手动复制');
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">题库管理</Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<Info />}
            onClick={() => setFormatDialogOpen(true)}
            sx={{ mr: 2 }}
          >
            格式说明
          </Button>
          <Button
            variant="outlined"
            startIcon={<UploadFile />}
            onClick={handleImportJson}
            sx={{ mr: 2 }}
          >
            导入JSON
          </Button>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => setNewBankDialogOpen(true)}
          >
            新建题库
          </Button>
        </Box>
      </Box>

      {banks.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <FolderOpen sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" color="text.secondary" gutterBottom>
              还没有题库
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              点击"导入JSON"或"新建题库"开始使用
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <List>
          {banks.map((bank) => (
            <Box key={bank.id}>
              <ListItem
                disablePadding
                secondaryAction={
                  <IconButton edge="end" onClick={(e) => openMenu(e, bank)}>
                    <MoreVert />
                  </IconButton>
                }
              >
                <ListItemButton onClick={() => navigateTo(`/question-banks/${bank.id}`)}>
                  <ListItemText
                    primary={bank.title}
                    secondary={
                      <>
                        {bank.description && <span>{bank.description} • </span>}
                        <span>更新时间: {new Date(bank.updated_at * 1000).toLocaleString()}</span>
                      </>
                    }
                  />
                </ListItemButton>
              </ListItem>
              <Divider />
            </Box>
          ))}
        </List>
      )}

      {/* 右键菜单 */}
      <Menu
        open={Boolean(menuAnchor)}
        onClose={closeMenu}
        anchorEl={menuAnchor?.element}
      >
        <MenuItem
          onClick={() => {
            if (menuAnchor) openEditDialog(menuAnchor.bank);
          }}
        >
          重命名
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menuAnchor) {
              handleDeleteBank(menuAnchor.bank);
              closeMenu();
            }
          }}
        >
          删除
        </MenuItem>
      </Menu>

      {/* 新建题库对话框 */}
      <Dialog open={newBankDialogOpen} onClose={() => setNewBankDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>新建题库</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            label="题库名称"
            fullWidth
            value={bankTitle}
            onChange={(e) => setBankTitle(e.target.value)}
            sx={{ mt: 2 }}
          />
          <TextField
            label="题库描述（可选）"
            fullWidth
            multiline
            rows={3}
            value={bankDescription}
            onChange={(e) => setBankDescription(e.target.value)}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewBankDialogOpen(false)}>取消</Button>
          <Button variant="contained" onClick={handleCreateBank}>
            创建
          </Button>
        </DialogActions>
      </Dialog>

      {/* 编辑题库对话框 */}
      <Dialog open={editBankDialogOpen} onClose={() => setEditBankDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>编辑题库</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            label="题库名称"
            fullWidth
            value={bankTitle}
            onChange={(e) => setBankTitle(e.target.value)}
            sx={{ mt: 2 }}
          />
          <TextField
            label="题库描述（可选）"
            fullWidth
            multiline
            rows={3}
            value={bankDescription}
            onChange={(e) => setBankDescription(e.target.value)}
            sx={{ mt: 2 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditBankDialogOpen(false)}>取消</Button>
          <Button variant="contained" onClick={handleUpdateBank}>
            保存
          </Button>
        </DialogActions>
      </Dialog>

      {/* 格式说明对话框 */}
      <Dialog open={formatDialogOpen} onClose={() => setFormatDialogOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>JSON 格式说明</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            导入的JSON文件应该是一个数组，每个元素代表一道题目。支持的题型包括：选择题（choice）、判断题（judge）、填空题（blank）、简答题（short）、综合题（analysis）。
          </Typography>
          <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>
            字段说明：
          </Typography>
          <Box component="ul" sx={{ mb: 2, pl: 2 }}>
            <li><strong>number</strong>: 题目序号</li>
            <li><strong>original_number</strong>: 原始题号</li>
            <li><strong>type</strong>: 题型（choice/judge/blank/short/analysis）</li>
            <li><strong>question</strong>: 题干（必填）</li>
            <li><strong>options</strong>: 选项数组（选择题必填，其他题型填null）</li>
            <li><strong>image</strong>: 图片路径（可选，无图片填null）</li>
            <li><strong>answer</strong>: 答案和解析</li>
          </Box>
          <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 'bold' }}>
            示例格式：
          </Typography>
          <Box
            component="pre"
            sx={{
              p: 2,
              bgcolor: 'grey.100',
              borderRadius: 1,
              overflow: 'auto',
              maxHeight: '400px',
              fontSize: '0.875rem',
              fontFamily: 'monospace',
            }}
          >
            {JSON_FORMAT_EXAMPLE}
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFormatDialogOpen(false)}>关闭</Button>
          <Button variant="contained" startIcon={<ContentCopy />} onClick={handleCopyFormat}>
            复制示例
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
