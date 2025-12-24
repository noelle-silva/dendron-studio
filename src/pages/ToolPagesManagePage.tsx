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
  Checkbox,
  FormControlLabel,
  FormGroup,
} from '@mui/material';
import { Add, Edit, Delete } from '@mui/icons-material';
import { templateClient, toolPageClient } from '@/ui_system/modules/persistence_client';
import type { Template, ToolPage, ToolPageData } from '@/ui_system/modules/persistence_client';
import { useNotification } from '@/ui_system/modules/notification_module';

export function ToolPagesManagePage() {
  const { toast, confirm } = useNotification();
  const [toolPages, setToolPages] = useState<ToolPage[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPage, setEditingPage] = useState<ToolPage | null>(null);
  const [formData, setFormData] = useState<ToolPageData>({ name: '', template_ids: [] });

  useEffect(() => {
    loadToolPages();
    loadTemplates();
  }, []);

  async function loadToolPages() {
    try {
      const data = await toolPageClient.getToolPages();
      setToolPages(data);
    } catch (error) {
      console.error('Failed to load tool pages:', error);
    }
  }

  async function loadTemplates() {
    try {
      const data = await templateClient.getTemplates();
      setTemplates(data);
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  }

  function handleOpenDialog(page?: ToolPage) {
    if (page) {
      setEditingPage(page);
      setFormData({ name: page.name, template_ids: page.template_ids });
    } else {
      setEditingPage(null);
      setFormData({ name: '', template_ids: [] });
    }
    setDialogOpen(true);
  }

  function handleCloseDialog() {
    setDialogOpen(false);
    setEditingPage(null);
    setFormData({ name: '', template_ids: [] });
  }

  function handleTemplateToggle(templateId: number) {
    setFormData((prev) => ({
      ...prev,
      template_ids: prev.template_ids.includes(templateId)
        ? prev.template_ids.filter(id => id !== templateId)
        : [...prev.template_ids, templateId],
    }));
  }

  async function handleSave() {
    if (!formData.name.trim()) {
      toast.warning('请填写页面名称');
      return;
    }

    if (formData.template_ids.length === 0) {
      toast.warning('请至少选择一个模板');
      return;
    }

    try {
      if (editingPage) {
        await toolPageClient.updateToolPage(editingPage.id, formData);
      } else {
        await toolPageClient.createToolPage(formData);
      }
      await loadToolPages();
      handleCloseDialog();
    } catch (error) {
      console.error('Failed to save tool page:', error);
      toast.error('保存失败');
    }
  }

  async function handleDelete(id: number) {
    if (!(await confirm('确定要删除这个工具页面吗？'))) return;

    try {
      await toolPageClient.deleteToolPage(id);
      await loadToolPages();
    } catch (error) {
      console.error('Failed to delete tool page:', error);
      toast.error('删除失败');
    }
  }

  function getTemplateNames(templateIds: number[]): string {
    return templateIds
      .map(id => templates.find(t => t.id === id)?.name)
      .filter(Boolean)
      .join(', ');
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">AI工具页面管理</Typography>
        <Button variant="contained" startIcon={<Add />} onClick={() => handleOpenDialog()}>
          新建页面
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>页面名称</TableCell>
              <TableCell>可用模板</TableCell>
              <TableCell>创建时间</TableCell>
              <TableCell align="right">操作</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {toolPages.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} align="center">
                  <Typography color="text.secondary">暂无工具页面</Typography>
                </TableCell>
              </TableRow>
            ) : (
              toolPages.map((page) => (
                <TableRow key={page.id}>
                  <TableCell>{page.name}</TableCell>
                  <TableCell>
                    <Typography noWrap sx={{ maxWidth: 400 }}>
                      {getTemplateNames(page.template_ids)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {new Date(page.created_at * 1000).toLocaleDateString()}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton size="small" onClick={() => handleOpenDialog(page)}>
                      <Edit />
                    </IconButton>
                    <IconButton size="small" onClick={() => handleDelete(page.id)}>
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
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="sm" fullWidth>
        <DialogTitle>{editingPage ? '编辑工具页面' : '新建工具页面'}</DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="页面名称"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            margin="normal"
          />
          <Typography variant="subtitle2" sx={{ mt: 2, mb: 1 }}>
            选择可用的模板
          </Typography>
          <FormGroup>
            {templates.length === 0 ? (
              <Typography color="text.secondary" variant="body2">
                暂无可用模板，请先创建模板
              </Typography>
            ) : (
              templates.map((template) => (
                <FormControlLabel
                  key={template.id}
                  control={
                    <Checkbox
                      checked={formData.template_ids.includes(template.id)}
                      onChange={() => handleTemplateToggle(template.id)}
                    />
                  }
                  label={template.name}
                />
              ))
            )}
          </FormGroup>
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
