import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Typography,
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import { templateClient } from '@/ui_system/modules/persistence_client';
import type { Template, TemplateData } from '@/ui_system/modules/persistence_client';
import { useNotification } from '@/ui_system/modules/notification_module';

export function TemplateManagePage() {
  const { toast, confirm } = useNotification();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [formData, setFormData] = useState<TemplateData>({ name: '', content: '' });

  useEffect(() => {
    loadTemplates();
  }, []);

  async function loadTemplates() {
    try {
      const data = await templateClient.getTemplates();
      setTemplates(data);
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  }

  function handleOpenDialog(template?: Template) {
    if (template) {
      setEditingTemplate(template);
      setFormData({ name: template.name, content: template.content });
    } else {
      setEditingTemplate(null);
      setFormData({ name: '', content: '' });
    }
    setDialogOpen(true);
  }

  function handleCloseDialog() {
    setDialogOpen(false);
    setEditingTemplate(null);
    setFormData({ name: '', content: '' });
  }

  async function handleSave() {
    if (!formData.name.trim() || !formData.content.trim()) {
      toast.warning('请填写模板名称和内容');
      return;
    }

    try {
      if (editingTemplate) {
        await templateClient.updateTemplate(editingTemplate.id, formData);
      } else {
        await templateClient.createTemplate(formData);
      }
      await loadTemplates();
      handleCloseDialog();
    } catch (error) {
      console.error('Failed to save template:', error);
      toast.error('保存失败');
    }
  }

  async function handleDelete(id: number) {
    if (!(await confirm('确定要删除这个模板吗？'))) return;

    try {
      await templateClient.deleteTemplate(id);
      await loadTemplates();
    } catch (error) {
      console.error('Failed to delete template:', error);
      toast.error('删除失败');
    }
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">提示词模板管理</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => handleOpenDialog()}>
          新建模板
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>名称</TableCell>
              <TableCell>内容预览</TableCell>
              <TableCell>创建时间</TableCell>
              <TableCell align="right">操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {templates.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  <Typography color="text.secondary">暂无模板</Typography>
                </TableCell>
              </TableRow>
            ) : (
              templates.map((template) => (
                <TableRow key={template.id}>
                  <TableCell>{template.name}</TableCell>
                  <TableCell>
                    <Typography noWrap sx={{ maxWidth: 400 }}>
                      {template.content}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {new Date(template.created_at * 1000).toLocaleDateString()}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => handleOpenDialog(template)}>
                      <Edit />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDelete(template.id)}>
                      <Delete />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* 编辑对话框 */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>{editingTemplate ? '编辑模板' : '新建模板'}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="模板名称"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            margin="normal"
          />
          <TextField
            fullWidth
            multiline
            rows={10}
            label="模板内容"
            value={formData.content}
            onChange={(e) => setFormData({ ...formData, content: e.target.value })}
            margin="normal"
            placeholder="输入提示词模板内容..."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>取消</Button>
          <Button onClick={handleSave} variant="contained">
            保存
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
