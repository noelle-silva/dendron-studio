import { useState, useEffect, useRef } from 'react';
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
  Autocomplete,
  Avatar,
} from '@mui/material';
import { Add, Edit, Delete, Check, Close, PhotoCamera } from '@mui/icons-material';
import { PageContainer } from '@/ui_system/modules/layout_module';
import { aiConfig, imageClient } from '@/ui_system/modules/persistence_client';
import { getModels } from '@/ui_system/modules/request_client';
import type { Role, RoleData, Provider } from '@/ui_system/modules/persistence_client/types';
import { convertFileSrc } from '@/ui_system/services/tauri';
import { useNotification } from '@/ui_system/modules/notification_module';

export function RolesPage() {
  const { toast, confirm } = useNotification();
  const [roles, setRoles] = useState<Role[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState<RoleData>({
    name: '',
    systemPrompt: '',
    providerId: 0,
    model: '',
    temperature: 0.7,
    maxTokens: 2000,
    isActive: true,
  });
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = async () => {
    try {
      const [rolesData, providersData] = await Promise.all([
        aiConfig.getRoles(false),
        aiConfig.getProviders(false),
      ]);
      setRoles(rolesData);
      setProviders(providersData);
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenDialog = async (role?: Role) => {
    if (role) {
      setEditingRole(role);
      setFormData({
        name: role.name,
        systemPrompt: role.systemPrompt,
        providerId: role.providerId,
        model: role.model,
        temperature: role.temperature,
        maxTokens: role.maxTokens,
        isActive: role.isActive,
        avatarPath: role.avatarPath,
      });

      // 加载头像预览
      if (role.avatarPath) {
        try {
          const fullPath = await imageClient.getImagePath(role.avatarPath);
          const url = convertFileSrc(fullPath);
          setAvatarPreview(url);
        } catch (error) {
          console.error('Failed to load avatar:', error);
          setAvatarPreview(null);
        }
      } else {
        setAvatarPreview(null);
      }

      // 加载该供应商的模型列表
      try {
        const modelList = await getModels(role.providerId);
        setModels(modelList);
      } catch (error) {
        console.error('Failed to load models:', error);
        setModels([]);
      }
    } else {
      const defaultProviderId = providers.length > 0 ? providers[0].id : 0;
      setEditingRole(null);
      setFormData({
        name: '',
        systemPrompt: '',
        providerId: defaultProviderId,
        model: '',
        temperature: 0.7,
        maxTokens: 2000,
        isActive: true,
      });
      setAvatarPreview(null);

      // 加载默认供应商的模型列表
      if (defaultProviderId > 0) {
        try {
          const modelList = await getModels(defaultProviderId);
          setModels(modelList);
        } catch (error) {
          console.error('Failed to load models:', error);
          setModels([]);
        }
      }
    }

    setOpenDialog(true);
  };

  const handleProviderChange = async (providerId: number) => {
    setFormData({ ...formData, providerId, model: '' });

    // 加载新供应商的模型列表
    try {
      const modelList = await getModels(providerId);
      setModels(modelList);
    } catch (error) {
      console.error('Failed to load models:', error);
      setModels([]);
    }
  };

  const handleCloseDialog = () => {
    setOpenDialog(false);
    setEditingRole(null);
    setAvatarPreview(null);
  };

  const handleAvatarSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      // 转换为 base64
      const base64 = await imageClient.fileToBase64(file);
      const extension = imageClient.getFileExtension(file.name);

      // 上传头像
      const avatarPath = await imageClient.uploadAvatar(base64, extension);

      // 更新表单数据
      setFormData({ ...formData, avatarPath });

      // 显示预览
      const fullPath = await imageClient.getImagePath(avatarPath);
      const url = convertFileSrc(fullPath);
      setAvatarPreview(url);
    } catch (error) {
      console.error('Failed to upload avatar:', error);
      toast.error('头像上传失败');
    }

    // 清空 input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async () => {
    try {
      if (editingRole) {
        await aiConfig.updateRole(editingRole.id, formData);
      } else {
        await aiConfig.createRole(formData);
      }
      await loadData();
      handleCloseDialog();
    } catch (error) {
      console.error('Failed to save role:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (await confirm('确定要删除此角色吗？')) {
      try {
        await aiConfig.deleteRole(id);
        await loadData();
      } catch (error) {
        console.error('Failed to delete role:', error);
      }
    }
  };

  const getProviderName = (providerId: number) => {
    const provider = providers.find((p) => p.id === providerId);
    return provider ? provider.name : '未知';
  };

  return (
    <PageContainer title="AI 角色管理">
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
          <Typography variant="h5">AI 角色列表</Typography>
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={() => handleOpenDialog()}
            disabled={providers.length === 0}
          >
            添加角色
          </Button>
        </Box>

        {providers.length === 0 && (
          <Box sx={{ mb: 2, p: 2, bgcolor: 'warning.light', borderRadius: 1 }}>
            <Typography variant="body2">
              请先在"AI 供应商"页面添加至少一个供应商，才能创建角色。
            </Typography>
          </Box>
        )}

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
                    <TableCell>角色名称</TableCell>
                    <TableCell>供应商</TableCell>
                    <TableCell>模型</TableCell>
                    <TableCell>Temperature</TableCell>
                    <TableCell>Max Tokens</TableCell>
                    <TableCell>状态</TableCell>
                    <TableCell align="right">操作</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {roles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center">
                        <Typography variant="body2" color="text.secondary">
                          暂无数据
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ) : (
                    roles.map((role) => (
                      <TableRow key={role.id}>
                        <TableCell>{role.name}</TableCell>
                        <TableCell>{getProviderName(role.providerId)}</TableCell>
                        <TableCell>{role.model}</TableCell>
                        <TableCell>{role.temperature ?? '-'}</TableCell>
                        <TableCell>{role.maxTokens ?? '-'}</TableCell>
                        <TableCell>
                          {role.isActive ? (
                            <Chip icon={<Check />} label="启用" color="success" size="small" />
                          ) : (
                            <Chip icon={<Close />} label="禁用" color="default" size="small" />
                          )}
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenDialog(role)}
                            title="编辑"
                          >
                            <Edit fontSize="small" />
                          </IconButton>
                          <IconButton
                            size="small"
                            onClick={() => handleDelete(role.id)}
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

        <Dialog open={openDialog} onClose={handleCloseDialog} maxWidth="md" fullWidth
          TransitionProps={{
            timeout: 300,
          }}
          PaperProps={{
            sx: {
              borderRadius: 2,
            },
          }}
        >
          <DialogTitle>{editingRole ? '编辑角色' : '添加角色'}</DialogTitle>
          <DialogContent>
            <Box sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {/* 头像上传 */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar
                  src={avatarPreview || undefined}
                  sx={{ width: 80, height: 80 }}
                >
                  {!avatarPreview && formData.name.charAt(0).toUpperCase()}
                </Avatar>
                <Box>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleAvatarSelect}
                  />
                  <Button
                    variant="outlined"
                    startIcon={<PhotoCamera />}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    选择头像
                  </Button>
                  <Typography variant="caption" display="block" sx={{ mt: 1, color: 'text.secondary' }}>
                    建议尺寸: 200x200
                  </Typography>
                </Box>
              </Box>

              <TextField
                label="角色名称"
                fullWidth
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
              <FormControl fullWidth>
                <InputLabel>供应商</InputLabel>
                <Select
                  value={formData.providerId}
                  label="供应商"
                  onChange={(e) => handleProviderChange(Number(e.target.value))}
                >
                  {providers.map((provider) => (
                    <MenuItem key={provider.id} value={provider.id}>
                      {provider.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <Autocomplete
                freeSolo
                options={models}
                value={formData.model}
                onChange={(_, value) => {
                  setFormData({ ...formData, model: value || '' });
                }}
                inputValue={formData.model}
                onInputChange={(_, value) => {
                  setFormData({ ...formData, model: value });
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="模型名称"
                    placeholder="点击选择或输入模型"
                  />
                )}
                slotProps={{
                  popper: {
                    style: { zIndex: 1400 }
                  }
                }}
              />
              <TextField
                label="系统提示词"
                fullWidth
                multiline
                rows={4}
                value={formData.systemPrompt}
                onChange={(e) => setFormData({ ...formData, systemPrompt: e.target.value })}
                placeholder="你是一个..."
              />
              <Box sx={{ display: 'flex', gap: 2 }}>
                <TextField
                  label="Temperature"
                  type="number"
                  fullWidth
                  value={formData.temperature ?? ''}
                  onChange={(e) => setFormData({ ...formData, temperature: e.target.value ? Number(e.target.value) : undefined })}
                  inputProps={{ min: 0, max: 1, step: 0.1 }}
                />
                <TextField
                  label="Max Tokens"
                  type="number"
                  fullWidth
                  value={formData.maxTokens ?? ''}
                  onChange={(e) => setFormData({ ...formData, maxTokens: e.target.value ? Number(e.target.value) : undefined })}
                  inputProps={{ min: 1 }}
                />
              </Box>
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
