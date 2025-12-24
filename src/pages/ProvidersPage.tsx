import { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  TextField,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import { Add, Edit, Delete, Check, Close } from '@mui/icons-material';
import { PageContainer } from '@/ui_system/modules/layout_module';
import { aiConfig } from '@/ui_system/modules/persistence_client';
import type { Provider, ProviderData } from '@/ui_system/modules/persistence_client/types';
import { useNotification } from '@/ui_system/modules/notification_module';

export function ProvidersPage() {
  const { confirm } = useNotification();
  const [providers, setProviders] = useState<Provider[]>([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);
  const [formData, setFormData] = useState<ProviderData>({
    name: '',
    baseUrl: '',
    protocol: 'openai',
    apiKey: '',
    isActive: true,
  });

  const loadProviders = async () => {
    try {
      const data = await aiConfig.getProviders(false);
      setProviders(data);
    } catch (error) {
      console.error('Failed to load providers:', error);
    }
  };

  useEffect(() => {
    loadProviders();
  }, []);

  const handleOpenDialog = (provider?: Provider) => {
    if (provider) {
      setEditingProvider(provider);
      setFormData({
        name: provider.name,
        baseUrl: provider.baseUrl,
        protocol: provider.protocol,
        apiKey: provider.apiKey,
        isActive: provider.isActive,
      });
    } else {
      setEditingProvider(null);
      setFormData({
        name: '',
        baseUrl: '',
        protocol: 'openai',
        apiKey: '',
        isActive: true,
      });
    }
    setOpenDialog(true);
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingProvider(null);
  };

  const handleSubmit = async () => {
    try {
      if (editingProvider) {
        await aiConfig.updateProvider(editingProvider.id, formData);
      } else {
        await aiConfig.createProvider(formData);
      }
      await loadProviders();
      handleCloseDialog();
    } catch (error) {
      console.error('Failed to save provider:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (await confirm('确定要删除此供应商吗？关联的角色也会被删除。')) {
      try {
        await aiConfig.deleteProvider(id);
        await loadProviders();
      } catch (error) {
        console.error('Failed to delete provider:', error);
      }
    }
  };

  return (
    <PageContainer title="AI 供应商管理">
      <Box
        sx={{
          p: 3,
          opacity: 0,
          animation: 'fadeInUp 0.5s cubic-bezier(0.215, 0.61, 0.355, 1) forwards',
          animationDelay: '0.1s',
          '@keyframes fadeInUp': {
            from: { opacity: 0, transform: 'translateY(20px)' },
            to: { opacity: 1, transform: 'translateY(0)' },
          },
        }}
      >
        <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h5">AI 供应商列表</Typography>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => handleOpenDialog()}
          >
            添加供应商
          </Button>
        </Box>

        <Card
          sx={{
            transition: 'all 0.3s',
            '&:hover': {
              boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
            },
          }}
        >
          <CardContent>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>名称</TableCell>
                    <TableCell>API 地址</TableCell>
                    <TableCell>协议</TableCell>
                    <TableCell>状态</TableCell>
                    <TableCell align="right">操作</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {providers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        <Typography variant="body2" color="text.secondary">
                          暂无数据
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    providers.map((provider) => (
                      <TableRow key={provider.id}>
                        <TableCell>{provider.name}</TableCell>
                        <TableCell>{provider.baseUrl}</TableCell>
                        <TableCell>
                          <Chip label={provider.protocol} size="small" />
                        </TableCell>
                        <TableCell>
                          {provider.isActive ? (
                            <Chip icon={<Check />} label="启用" color="success" size="small" />
                          ) : (
                            <Chip icon={<Close />} label="禁用" color="default" size="small" />
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenDialog(provider)}
                            title="编辑"
                          >
                            <Edit fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => handleDelete(provider.id)}
                            title="删除"
                            color="error"
                          >
                            <Delete fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>

        <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="sm" fullWidth
          TransitionProps={{
            timeout: 300,
          }}
          PaperProps={{
            sx: {
              borderRadius: 2,
            },
          }}
        >
          <DialogTitle>{editingProvider ? '编辑供应商' : '添加供应商'}</DialogTitle>
          <DialogContent>
            <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <TextField
                label="供应商名称"
                fullWidth
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
              <TextField
                label="API 地址"
                fullWidth
                value={formData.baseUrl}
                onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
              />
              <FormControl fullWidth>
                <InputLabel>协议类型</InputLabel>
                <Select
                  value={formData.protocol}
                  label="协议类型"
                  onChange={(e) => setFormData({ ...formData, protocol: e.target.value })}
                >
                  <MenuItem value="openai">OpenAI</MenuItem>
                  <MenuItem value="anthropic">Anthropic</MenuItem>
                  <MenuItem value="gemini">Gemini</MenuItem>
                </Select>
              </FormControl>
              <TextField
                label="API Key"
                fullWidth
                type="password"
                value={formData.apiKey}
                onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })}
              />
            </Box>
          </DialogContent>
          <DialogActions>
            <Button onClick={handleCloseDialog}>取消</Button>
            <Button onClick={handleSubmit} variant="contained">
              保存
            </Button>
          </DialogActions>
        </Dialog>
      </Box>
    </PageContainer>
  );
}
