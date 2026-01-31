import { invoke, Commands } from '@/ui_system/services/tauri';
import type { QuestionBank, QuestionBankData, Question, QuestionData, QuestionAnnotation, QuestionAnnotationData } from './questionBankTypes';

function mapQuestionBank(raw: any): QuestionBank {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

function mapQuestion(raw: any): Question {
  return {
    id: raw.id,
    bank_id: raw.bank_id,
    content: raw.content,
    metadata: raw.metadata,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

function mapQuestionAnnotation(raw: any): QuestionAnnotation {
  return {
    id: raw.id,
    question_id: raw.question_id,
    selection_text: raw.selection_text,
    selection_start: raw.selection_start,
    selection_end: raw.selection_end,
    question: raw.question,
    answer: raw.answer,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export const questionBankClient = {
  // 题库管理
  async getQuestionBanks(): Promise<QuestionBank[]> {
    const raw = await invoke<any[]>(Commands.getQuestionBanks, {});
    return raw.map(mapQuestionBank);
  },

  async getQuestionBank(id: number): Promise<QuestionBank> {
    const raw = await invoke<any>(Commands.getQuestionBank, { id });
    return mapQuestionBank(raw);
  },

  async createQuestionBank(data: QuestionBankData): Promise<number> {
    return invoke<number>(Commands.createQuestionBank, {
      title: data.title,
      description: data.description || null,
    });
  },

  async updateQuestionBank(id: number, data: Partial<QuestionBankData>): Promise<void> {
    return invoke<void>(Commands.updateQuestionBank, {
      id,
      title: data.title,
      description: data.description,
    });
  },

  async deleteQuestionBank(id: number): Promise<void> {
    return invoke<void>(Commands.deleteQuestionBank, { id });
  },

  async importFromJson(jsonStr: string): Promise<number> {
    return invoke<number>(Commands.importQuestionBankFromJson, { jsonStr });
  },

  // 题目管理
  async getQuestions(bankId: number): Promise<Question[]> {
    const raw = await invoke<any[]>(Commands.getQuestions, { bankId });
    return raw.map(mapQuestion);
  },

  async getQuestion(id: number): Promise<Question> {
    const raw = await invoke<any>(Commands.getQuestion, { id });
    return mapQuestion(raw);
  },

  async createQuestion(data: QuestionData): Promise<number> {
    return invoke<number>(Commands.createQuestion, {
      bankId: data.bank_id,
      content: data.content,
      metadata: data.metadata || null,
    });
  },

  async updateQuestion(id: number, data: Partial<QuestionData>): Promise<void> {
    return invoke<void>(Commands.updateQuestion, {
      id,
      content: data.content,
      metadata: data.metadata,
    });
  },

  async deleteQuestion(id: number): Promise<void> {
    return invoke<void>(Commands.deleteQuestion, { id });
  },

  // 题目批注管理
  async createQuestionAnnotation(data: QuestionAnnotationData): Promise<number> {
    return invoke<number>(Commands.createQuestionAnnotation, {
      questionId: data.question_id,
      selectionText: data.selection_text,
      selectionStart: data.selection_start,
      selectionEnd: data.selection_end,
      question: data.question,
      answer: data.answer,
    });
  },

  async getQuestionAnnotations(questionId: number): Promise<QuestionAnnotation[]> {
    const raw = await invoke<any[]>(Commands.getQuestionAnnotations, { questionId });
    return raw.map(mapQuestionAnnotation);
  },

  async deleteQuestionAnnotation(id: number): Promise<void> {
    return invoke<void>(Commands.deleteQuestionAnnotation, { id });
  },

  // 题目图片上传
  async uploadQuestionImage(imageData: string, extension: string): Promise<string> {
    return invoke<string>(Commands.uploadQuestionImage, { imageData, extension });
  },
};
