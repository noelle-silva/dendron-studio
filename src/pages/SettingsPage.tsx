import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Box, Typography, Paper, Switch, Slider, TextField, Button, IconButton, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { Clear as ClearIcon } from '@mui/icons-material';
import { useTheme } from '@/ui_system/modules/theme_module';
import { useLocalStorage } from '@/ui_system/hooks';
import { invoke } from '@tauri-apps/api/core';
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

export function SettingsPage() {
  const { mode, toggleTheme } = useTheme();
  const [fontSize, setFontSize] = useLocalStorage<number>('chatFontSize', 16);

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

  const loadKeyboardShortcuts = async () => {
    try {
      const data = await invoke<KeyboardShortcut[]>('get_all_keyboard_shortcuts');
      dispatch(loadShortcuts(data));
    } catch (error) {
      console.error('Failed to load keyboard shortcuts:', error);
    }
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
      const isUsed = await invoke<boolean>('is_key_combination_used', {
        keyCombination: capturedKey,
        excludeAction: editingAction,
      });

      if (isUsed) {
        setConflictError('该快捷键已被其他操作使用');
        return;
      }

      // 更新到数据库
      await invoke('update_keyboard_shortcut', {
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
      await invoke('update_keyboard_shortcut', {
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
                      readOnly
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
                      readOnly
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
