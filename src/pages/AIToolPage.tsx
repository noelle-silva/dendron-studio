import { useState, useEffect } from 'react';
import { Box, TextField, Button, Paper, Select, MenuItem, FormControl, InputLabel, Typography, CircularProgress } from '@mui/material';
import { Send } from '@mui/icons-material';
import { useParams } from 'react-router-dom';
import { templateClient, toolPageClient, aiConfig } from '@/ui_system/modules/persistence_client';
import type { Template, ToolPage, Provider } from '@/ui_system/modules/persistence_client';
import { sendDirectMessage, getModels } from '@/ui_system/modules/request_client/chat';

export function AIToolPage() {
  const { toolPageId } = useParams<{ toolPageId: string }>();
  const [toolPage, setToolPage] = useState<ToolPage | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [models, setModels] = useState<string[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);
  const [selectedProviderId, setSelectedProviderId] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState<string>('');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    loadToolPage();
    loadProviders();
  }, [toolPageId]);

  useEffect(() => {
    if (toolPage) {
      loadTemplates();
    }
  }, [toolPage]);

  useEffect(() => {
    if (selectedProviderId) {
      loadModels();
    }
  }, [selectedProviderId]);

  async function loadToolPage() {
    if (!toolPageId) return;
    try {
      const pages = await toolPageClient.getToolPages();
      const page = pages.find(p => p.id === parseInt(toolPageId));
      if (page) {
        setToolPage(page);
      }
    } catch (error) {
      console.error('Failed to load tool page:', error);
    }
  }

  async function loadTemplates() {
    if (!toolPage) return;
    try {
      const allTemplates = await templateClient.getTemplates();
      const filtered = allTemplates.filter(t => toolPage.template_ids.includes(t.id));
      setTemplates(filtered);
      if (filtered.length > 0 && !selectedTemplateId) {
        setSelectedTemplateId(filtered[0].id);
      }
    } catch (error) {
      console.error('Failed to load templates:', error);
    }
  }

  async function loadProviders() {
    try {
      const providerList = await aiConfig.getProviders();
      setProviders(providerList);
      if (providerList.length > 0 && !selectedProviderId) {
        setSelectedProviderId(providerList[0].id!);
      }
    } catch (error) {
      console.error('Failed to load providers:', error);
    }
  }

  async function loadModels() {
    if (!selectedProviderId) return;
    try {
      const modelList = await getModels(selectedProviderId);
      setModels(modelList);
      if (modelList.length > 0) {
        setSelectedModel(modelList[0]);
      }
    } catch (error) {
      console.error('Failed to load models:', error);
    }
  }

  async function handleSend() {
    if (!inputText.trim() || !selectedTemplateId || !selectedProviderId || !selectedModel || isLoading) return;

    const template = templates.find(t => t.id === selectedTemplateId);
    if (!template) return;

    setIsLoading(true);
    setOutputText('');

    try {
      // 直接发送消息，不需要创建临时角色
      const response = await sendDirectMessage(
        selectedProviderId,
        selectedModel,
        template.content,  // 模板内容作为system prompt
        inputText,         // 用户输入
      );

      setOutputText(response);
    } catch (error) {
      console.error('Failed to get AI response:', error);
      setOutputText(`错误：${error}`);
    } finally {
      setIsLoading(false);
    }
  }

  if (!toolPage) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* 顶部选择栏 */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', gap: 2, alignItems: 'center' }}>
        <FormControl sx={{ minWidth: 150 }} size="small">
          <InputLabel>AI 供应商</InputLabel>
          <Select
            value={selectedProviderId || ''}
            label="AI 供应商"
            onChange={(e) => {
              setSelectedProviderId(e.target.value as number);
              setSelectedModel(''); // 重置模型选择
            }}
          >
            {providers.map((provider) => (
              <MenuItem key={provider.id} value={provider.id!}>
                {provider.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 150 }} size="small">
          <InputLabel>模型</InputLabel>
          <Select
            value={selectedModel}
            label="模型"
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={!selectedProviderId || models.length === 0}
          >
            {models.map((model) => (
              <MenuItem key={model} value={model}>
                {model}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl sx={{ minWidth: 200 }} size="small">
          <InputLabel>提示词模板</InputLabel>
          <Select
            value={selectedTemplateId || ''}
            label="提示词模板"
            onChange={(e) => setSelectedTemplateId(e.target.value as number)}
          >
            {templates.map((template) => (
              <MenuItem key={template.id} value={template.id}>
                {template.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button
          variant="contained"
          startIcon={isLoading ? <CircularProgress size={16} color="inherit" /> : <Send />}
          onClick={handleSend}
          disabled={!inputText.trim() || !selectedTemplateId || !selectedProviderId || !selectedModel || isLoading}
        >
          发送
        </Button>
      </Box>

      {/* 左右布局：输入和输出 */}
      <Box sx={{ flex: 1, display: 'flex', gap: 2, p: 2, overflow: 'hidden' }}>
        {/* 左侧输入框 */}
        <Paper elevation={1} sx={{ flex: 1, p: 2, display: 'flex', flexDirection: 'column' }}>
          <Typography variant="h6" gutterBottom>
            输入
          </Typography>
          <TextField
            multiline
            fullWidth
            placeholder="在这里输入内容..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            sx={{ flex: 1 }}
            InputProps={{
              sx: { height: '100%', alignItems: 'flex-start' }
            }}
          />
        </Paper>

        {/* 右侧输出框 */}
        <Paper elevation={1} sx={{ flex: 1, p: 2, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <Typography variant="h6" gutterBottom>
            输出
          </Typography>
          <Box sx={{ flex: 1, overflowY: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
            {isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%' }}>
                <CircularProgress />
              </Box>
            ) : (
              outputText || <Typography color="text.secondary">AI的回复将显示在这里...</Typography>
            )}
          </Box>
        </Paper>
      </Box>
    </Box>
  );
}
