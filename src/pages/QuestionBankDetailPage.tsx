import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuestionBankNavigation } from '@/hooks/useQuestionBankNavigation';
import {
  Box,
  Typography,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Divider,
  Breadcrumbs,
  Link,
  Card,
  CardContent,
  Chip,
} from '@mui/material';
import {
  QuizOutlined,
} from '@mui/icons-material';
import { questionBankClient } from '@/ui_system/modules/persistence_client/questionBankClient';
import type { QuestionBank, Question } from '@/ui_system/modules/persistence_client/questionBankTypes';
import { navigateTo } from '@/ui_system/modules/router_module';
import { useNotification } from '@/ui_system/modules/notification_module';

export function QuestionBankDetailPage() {
  useQuestionBankNavigation();
  const { toast } = useNotification();
  const { bankId } = useParams<{ bankId: string }>();
  const [bank, setBank] = useState<QuestionBank | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);

  useEffect(() => {
    if (bankId) {
      loadBank(parseInt(bankId));
      loadQuestions(parseInt(bankId));
    }
  }, [bankId]);

  async function loadBank(id: number) {
    try {
      const data = await questionBankClient.getQuestionBank(id);
      setBank(data);
    } catch (error) {
      console.error('加载题库失败:', error);
      toast.error('加载题库失败');
    }
  }

  async function loadQuestions(id: number) {
    try {
      const list = await questionBankClient.getQuestions(id);
      setQuestions(list);
    } catch (error) {
      console.error('加载题目失败:', error);
      toast.error('加载题目失败');
    }
  }

  function getQuestionPreview(question: Question): string {
    // 解析metadata获取题目内容预览
    try {
      if (question.metadata) {
        const meta = JSON.parse(question.metadata);
        return meta.question || question.content;
      }
    } catch (e) {
      // 忽略解析错误
    }
    return question.content.substring(0, 100);
  }

  function getQuestionType(question: Question): string {
    try {
      if (question.metadata) {
        const meta = JSON.parse(question.metadata);
        const typeMap: Record<string, string> = {
          choice: '选择题',
          blank: '填空题',
          judge: '判断题',
          short: '简答题',
          analysis: '综合题',
        };
        return typeMap[meta.type] || meta.type || '未知';
      }
    } catch (e) {
      // 忽略解析错误
    }
    return '未知';
  }

  if (!bank) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography>加载中...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1200, margin: '0 auto' }}>
      {/* 面包屑导航 */}
      <Breadcrumbs sx={{ mb: 3 }}>
        <Link
          underline="hover"
          color="inherit"
          sx={{ cursor: 'pointer' }}
          onClick={() => navigateTo('/question-banks')}
        >
          题库管理
        </Link>
        <Typography color="text.primary">{bank.title}</Typography>
      </Breadcrumbs>

      {/* 题库信息 */}
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" gutterBottom>
          {bank.title}
        </Typography>
        {bank.description && (
          <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
            {bank.description}
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary">
          共 {questions.length} 道题目
        </Typography>
      </Box>

      {/* 题目列表 */}
      {questions.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <QuizOutlined sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
            <Typography variant="h6" color="text.secondary">
              该题库暂无题目
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <List>
          {questions.map((question, index) => (
            <Box key={question.id}>
              <ListItem disablePadding>
                <ListItemButton onClick={() => navigateTo(`/questions/${question.id}`)}>
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body1">
                          {index + 1}. {getQuestionPreview(question)}
                        </Typography>
                        <Chip label={getQuestionType(question)} size="small" />
                      </Box>
                    }
                  />
                </ListItemButton>
              </ListItem>
              <Divider />
            </Box>
          ))}
        </List>
      )}
    </Box>
  );
}
