import { useEffect, useState } from 'react';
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
} from '@mui/icons-material';
import { questionBankClient } from '@/ui_system/modules/persistence_client/questionBankClient';
import type { QuestionBank } from '@/ui_system/modules/persistence_client/questionBankTypes';
import { navigateTo } from '@/ui_system/modules/router_module';

export function QuestionBankListPage() {
  const [banks, setBanks] = useState<QuestionBank[]>([]);
  const [newBankDialogOpen, setNewBankDialogOpen] = useState(false);
  const [editBankDialogOpen, setEditBankDialogOpen] = useState(false);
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
      alert('加载题库失败');
    }
  }

  async function handleCreateBank() {
    if (!bankTitle.trim()) {
      alert('请输入题库名称');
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
      alert('创建题库失败');
    }
  }

  async function handleUpdateBank() {
    if (!editingBank || !bankTitle.trim()) {
      alert('请输入题库名称');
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
      alert('更新题库失败');
    }
  }

  async function handleDeleteBank(bank: QuestionBank) {
    if (!confirm(`确定删除题库"${bank.title}"吗？这将删除该题库下的所有题目和批注。`)) {
      return;
    }

    try {
      await questionBankClient.deleteQuestionBank(bank.id);
      await loadBanks();
    } catch (error) {
      console.error('删除题库失败:', error);
      alert('删除题库失败');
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
        alert('导入成功！');
        await loadBanks();
        // 跳转到新导入的题库
        navigateTo(`/question-banks/${bankId}`);
      } catch (error) {
        console.error('导入失败:', error);
        alert(`导入失败: ${error}`);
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

  return (
    <Box sx={{ p: 3, maxWidth: 1200, margin: '0 auto' }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">题库管理</Typography>
        <Box>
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
    </Box>
  );
}
