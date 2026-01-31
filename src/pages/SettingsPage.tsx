import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Box, Typography, Paper, Switch, Slider, TextField, Button, IconButton, ToggleButton, ToggleButtonGroup, MenuItem } from '@mui/material';
import { Clear as ClearIcon } from '@mui/icons-material';
import { useTheme, DEFAULT_COLOR_PRESET } from '@/ui_system/modules/theme_module';
import type { ThemeMode, ColorPreset } from '@/ui_system/modules/theme_module';
import { useLocalStorage } from '@/ui_system/hooks';
import { invoke, Commands } from '@/ui_system/services/tauri';
import type { RootState } from '@/ui_system/modules/store_module';
import { loadShortcuts, updateShortcut } from '@/store/keyboardShortcutsSlice';
import type { KeyboardShortcut } from '@/store/keyboardShortcutsSlice';
import { setEdgeStyle } from '@/store/recursiveChatSlice';
import type { EdgeStyleType } from '@/store/recursiveChatSlice';
import { buildKeyCombination } from '@/utils/keyboardUtils';

// 操作名称映射（硬编码支持的快捷键操作）
const ACTION_LABELS: Record<string, string> = {
  toggle_selected_node: '展开/收起当前节点',
  toggle_context_path: '展开/收起上下文通路',
  toggle_all_nodes: '展开/收起所有节点',
  create_child_draft: '创建子节点',
  create_sibling_draft: '创建同级节点',
  focus_draft_input: '聚焦草稿节点输入框',
  viewport_zoom_in: '视角放大',
  viewport_zoom_out: '视角缩小',
};

// 按顺序显示的操作列表
const ORDERED_ACTIONS = [
  'toggle_selected_node',
  'toggle_context_path',
  'toggle_all_nodes',
  'create_child_draft',
  'create_sibling_draft',
  'focus_draft_input',
  'viewport_zoom_in',
  'viewport_zoom_out',
];

type PresetForm = {
  id: string;
  name: string;
  mode: ThemeMode;
  primaryLight: string;
  primaryMain: string;
  primaryDark: string;
  secondaryLight: string;
  secondaryMain: string;
  secondaryDark: string;
  backgroundDefault: string;
  backgroundPaper: string;
  divider: string;
};

const presetToForm = (preset: ColorPreset): PresetForm => ({
  id: preset.id,
  name: preset.name,
  mode: preset.mode,
  primaryLight: preset.palette.primary['300'] || '#34495e',
  primaryMain: preset.palette.primary['500'] || '#2c3e50',
  primaryDark: preset.palette.primary['700'] || '#1c2833',
  secondaryLight: preset.palette.secondary['300'] || '#9b59b6',
  secondaryMain: preset.palette.secondary['500'] || '#8e44ad',
  secondaryDark: preset.palette.secondary['700'] || '#6c3483',
  backgroundDefault: preset.palette.background?.default || '#f8f9fa',
  backgroundPaper: preset.palette.background?.paper || '#ffffff',
  divider: preset.palette.divider || '#eceff1',
});

const formToPreset = (form: PresetForm): ColorPreset => ({
  id: form.id,
  name: form.name || '未命名预设',
  mode: form.mode,
  palette: {
    primary: {
      '300': form.primaryLight,
      '500': form.primaryMain,
      '700': form.primaryDark,
    },
    secondary: {
      '300': form.secondaryLight,
      '500': form.secondaryMain,
      '700': form.secondaryDark,
    },
    background: {
      default: form.backgroundDefault,
      paper: form.backgroundPaper,
    },
    divider: form.divider,
  },
});

export function SettingsPage() {
  const { mode, toggleTheme, presets, activePreset, setActivePreset, upsertPreset, deletePreset } = useTheme();
  const [fontSize, setFontSize] = useLocalStorage<number>('chatFontSize', 16);
  const [presetForm, setPresetForm] = useState<PresetForm>(() => presetToForm(activePreset));

  const dispatch = useDispatch();
  const shortcuts = useSelector((state: RootState) => state.keyboardShortcuts.shortcuts);
  const edgeStyle = useSelector((state: RootState) => state.recursiveChat.edgeStyle);
  const [editingAction, setEditingAction] = useState<string | null>(null);
  const [capturedKey, setCapturedKey] = useState<string>('');
  const [conflictError, setConflictError] = useState<string>('');

  // 加载快捷键配置
  useEffect(() => {
    loadKeyboardShortcuts();
  }, []);

  useEffect(() => {
    setPresetForm(presetToForm(activePreset));
  }, [activePreset]);

  const loadKeyboardShortcuts = async () => {
    try {
      const data = await invoke<KeyboardShortcut[]>('get_all_keyboard_shortcuts');
      dispatch(loadShortcuts(data));
    } catch (error) {
      console.error('Failed to load keyboard shortcuts:', error);
    }
  };

  const updatePresetField = <K extends keyof PresetForm>(key: K, value: PresetForm[K]) => {
    setPresetForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSavePreset = () => {
    const prepared = formToPreset(presetForm);
    upsertPreset(prepared);
  };

  const handleSaveAsNewPreset = () => {
    const newId = (crypto as any)?.randomUUID ? (crypto as any).randomUUID() : `preset-${Date.now()}`;
    const prepared = formToPreset({ ...presetForm, id: newId, name: `${presetForm.name || '预设'} 副本` });
    upsertPreset(prepared);
  };

  const handleDeletePreset = () => {
    deletePreset(activePreset.id);
  };

  // 开始捕获快捷键
  const startCapture = (action: string) => {
    setEditingAction(action);
    setCapturedKey('');
    setConflictError('');
  };

  // 停止捕获
  const stopCapture = () => {
    setEditingAction(null);
    setCapturedKey('');
    setConflictError('');
  };

  // 捕获键盘事件
  useEffect(() => {
    if (!editingAction) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();

      // ESC 键取消
      if (event.key === 'Escape') {
        stopCapture();
        return;
      }

      // 构建快捷键组合
      const combination = buildKeyCombination(event);
      setCapturedKey(combination);
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [editingAction]);

  // 保存快捷键
  const saveShortcut = async () => {
    if (!editingAction || !capturedKey) return;

    try {
      // 检查是否与其他操作冲突
      const isUsed = await invoke<boolean>(Commands.isKeyCombinationUsed, {
        keyCombination: capturedKey,
        excludeAction: editingAction,
      });

      if (isUsed) {
        setConflictError('该快捷键已被其他操作使用');
        return;
      }

      // 更新到数据库
      await invoke(Commands.updateKeyboardShortcut, {
        action: editingAction,
        keyCombination: capturedKey,
      });

      // 更新 Redux
      dispatch(updateShortcut({
        action: editingAction,
        key_combination: capturedKey,
      }));

      stopCapture();
    } catch (error) {
      console.error('Failed to save shortcut:', error);
      setConflictError('保存失败');
    }
  };

  // 清除快捷键
  const clearShortcut = async (action: string) => {
    try {
      await invoke(Commands.updateKeyboardShortcut, {
        action,
        keyCombination: null,
      });

      dispatch(updateShortcut({
        action,
        key_combination: null,
      }));
    } catch (error) {
      console.error('Failed to clear shortcut:', error);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Paper
        sx={{
          p: 4,
          maxWidth: 800,
          mx: 'auto',
          borderRadius: 1.5,
          boxShadow: '0 2px 4px rgba(0,0,0,0.02)',
          border: '1px solid rgba(255,255,255,0.5)',
          transition: 'all 0.3s',
          '&:hover': {
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            transform: 'translateY(-2px)',
          },
          opacity: 0,
          animation: 'fadeInUp 0.5s cubic-bezier(0.215, 0.61, 0.355, 1) forwards',
          animationDelay: '0.1s',
          '@keyframes fadeInUp': {
            from: { opacity: 0, transform: 'translateY(20px)' },
            to: { opacity: 1, transform: 'translateY(0)' },
          },
        }}
      >
        <Typography variant="h4" gutterBottom>
          设置
        </Typography>

        <Box sx={{ mt: 3 }}>
          <Typography variant="h6" gutterBottom>
            主题设置
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body1">
              {mode === 'dark' ? '暗色模式' : '亮色模式'}
            </Typography>
            <Switch
              checked={mode === 'dark'}
              onChange={toggleTheme}
            />
          </Box>
        </Box>

        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            色彩预设
          </Typography>
          <Typography variant="body2" color="text.secondary">
            自定义 Material 色阶（主色/次色/背景），支持保存并在预设间切换。
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 2 }}>
            <TextField
              select
              label="当前预设"
              size="small"
              value={activePreset.id}
              onChange={(e) => setActivePreset(e.target.value)}
              sx={{ minWidth: 220 }}
            >
              {presets.map((preset) => (
                <MenuItem key={preset.id} value={preset.id}>
                  {preset.name}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="outlined" size="small" onClick={() => setPresetForm(presetToForm(activePreset))}>
              同步当前预设
            </Button>
            <Button
              variant="outlined"
              size="small"
              color="error"
              disabled={activePreset.id === DEFAULT_COLOR_PRESET.id}
              onClick={handleDeletePreset}
            >
              删除当前预设
            </Button>
          </Box>

          <Box
            sx={{
              mt: 2,
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            }}
          >
            <TextField
              label="预设名称"
              size="small"
              value={presetForm.name}
              onChange={(e) => updatePresetField('name', e.target.value)}
            />
            <ToggleButtonGroup
              value={presetForm.mode}
              exclusive
              onChange={(_e, value: ThemeMode) => {
                if (value) {
                  updatePresetField('mode', value);
                }
              }}
              size="small"
              sx={{ height: 40 }}
            >
              <ToggleButton value="light">亮色</ToggleButton>
              <ToggleButton value="dark">暗色</ToggleButton>
            </ToggleButtonGroup>
            <TextField
              label="Primary 300"
              type="color"
              size="small"
              value={presetForm.primaryLight}
              onChange={(e) => updatePresetField('primaryLight', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Primary 500"
              type="color"
              size="small"
              value={presetForm.primaryMain}
              onChange={(e) => updatePresetField('primaryMain', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Primary 700"
              type="color"
              size="small"
              value={presetForm.primaryDark}
              onChange={(e) => updatePresetField('primaryDark', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Secondary 300"
              type="color"
              size="small"
              value={presetForm.secondaryLight}
              onChange={(e) => updatePresetField('secondaryLight', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Secondary 500"
              type="color"
              size="small"
              value={presetForm.secondaryMain}
              onChange={(e) => updatePresetField('secondaryMain', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Secondary 700"
              type="color"
              size="small"
              value={presetForm.secondaryDark}
              onChange={(e) => updatePresetField('secondaryDark', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="背景 default"
              type="color"
              size="small"
              value={presetForm.backgroundDefault}
              onChange={(e) => updatePresetField('backgroundDefault', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="背景 paper"
              type="color"
              size="small"
              value={presetForm.backgroundPaper}
              onChange={(e) => updatePresetField('backgroundPaper', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="分割线"
              type="color"
              size="small"
              value={presetForm.divider}
              onChange={(e) => updatePresetField('divider', e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Box>

          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
            <Button variant="contained" size="small" onClick={handleSavePreset}>
              保存并应用
            </Button>
            <Button variant="outlined" size="small" onClick={handleSaveAsNewPreset}>
              另存为新预设
            </Button>
          </Box>
        </Box>

        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            聊天界面设置
          </Typography>
          <Box sx={{ mt: 2 }}>
            <Typography variant="body1" gutterBottom>
              字体大小: {fontSize}px
            </Typography>
            <Slider
              value={fontSize}
              onChange={(_e, value) => setFontSize(value as number)}
              min={12}
              max={24}
              step={1}
              marks={[
                { value: 12, label: '12' },
                { value: 16, label: '16' },
                { value: 20, label: '20' },
                { value: 24, label: '24' },
              ]}
              sx={{ maxWidth: 400 }}
            />
          </Box>
        </Box>

        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            递归聊天设置
          </Typography>
          <Box sx={{ mt: 2 }}>
            <Typography variant="body1" gutterBottom>
              节点连线样式
            </Typography>
            <ToggleButtonGroup
              value={edgeStyle}
              exclusive
              onChange={(_e, value: EdgeStyleType) => {
                if (value !== null) {
                  dispatch(setEdgeStyle(value));
                }
              }}
              sx={{ mt: 1 }}
            >
              <ToggleButton value="smoothstep">
                平滑阶梯
              </ToggleButton>
              <ToggleButton value="default">
                贝塞尔曲线
              </ToggleButton>
            </ToggleButtonGroup>
          </Box>
        </Box>

        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            快捷键设置
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            点击输入框后按下想要设置的快捷键组合，按 ESC 取消
          </Typography>

          {ORDERED_ACTIONS.map((action) => {
            const shortcut = shortcuts[action];
            if (!shortcut) return null; // 如果数据库中没有这个操作，跳过

            return (
              <Box
                key={action}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 2,
                  mb: 2,
                  p: 2,
                  bgcolor: 'background.default',
                  borderRadius: 1,
                }}
              >
                <Typography variant="body1" sx={{ flex: '0 0 180px' }}>
                  {ACTION_LABELS[action]}:
                </Typography>

                {editingAction === action ? (
                  <>
                    <TextField
                      size="small"
                      value={capturedKey || '请按下快捷键...'}
                      slotProps={{ input: { readOnly: true } }}
                      sx={{ flex: 1 }}
                      error={!!conflictError}
                      helperText={conflictError}
                      autoFocus
                    />
                    <Button
                      variant="contained"
                      size="small"
                      onClick={saveShortcut}
                      disabled={!capturedKey || !!conflictError}
                    >
                      保存
                    </Button>
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={stopCapture}
                    >
                      取消
                    </Button>
                  </>
                ) : (
                  <>
                    <TextField
                      size="small"
                      value={shortcut.key_combination || '未设置'}
                      slotProps={{ input: { readOnly: true } }}
                      onClick={() => startCapture(action)}
                      sx={{ flex: 1, cursor: 'pointer' }}
                    />
                    {shortcut.key_combination && (
                      <IconButton
                        size="small"
                        onClick={() => clearShortcut(action)}
                        title="清除快捷键"
                      >
                        <ClearIcon />
                      </IconButton>
                    )}
                  </>
                )}
              </Box>
            );
          })}
        </Box>
      </Paper>
    </Box>
  );
}
