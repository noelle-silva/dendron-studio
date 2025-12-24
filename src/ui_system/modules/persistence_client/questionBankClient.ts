import { invoke } from '@/ui_system/services/tauri';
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
    const raw = await invoke<any[]>('get_question_banks', {});
    return raw.map(mapQuestionBank);
  },

  async getQuestionBank(id: number): Promise<QuestionBank> {
    const raw = await invoke<any>('get_question_bank', { id });
    return mapQuestionBank(raw);
  },

  async createQuestionBank(data: QuestionBankData): Promise<number> {
    return invoke<number>('create_question_bank', {
      title: data.title,
      description: data.description || null,
    });
  },

  async updateQuestionBank(id: number, data: Partial<QuestionBankData>): Promise<void> {
    return invoke<void>('update_question_bank', {
      id,
      title: data.title,
      description: data.description,
    });
  },

  async deleteQuestionBank(id: number): Promise<void> {
    return invoke<void>('delete_question_bank', { id });
  },

  async importFromJson(jsonStr: string): Promise<number> {
    return invoke<number>('import_question_bank_from_json', { jsonStr });
  },

  // 题目管理
  async getQuestions(bankId: number): Promise<Question[]> {
    const raw = await invoke<any[]>('get_questions', { bankId });
    return raw.map(mapQuestion);
  },

  async getQuestion(id: number): Promise<Question> {
    const raw = await invoke<any>('get_question', { id });
    return mapQuestion(raw);
  },

  async createQuestion(data: QuestionData): Promise<number> {
    return invoke<number>('create_question', {
      bankId: data.bank_id,
      content: data.content,
      metadata: data.metadata || null,
    });
  },

  async updateQuestion(id: number, data: Partial<QuestionData>): Promise<void> {
    return invoke<void>('update_question', {
      id,
      content: data.content,
      metadata: data.metadata,
    });
  },

  async deleteQuestion(id: number): Promise<void> {
    return invoke<void>('delete_question', { id });
  },

  // 题目批注管理
  async createQuestionAnnotation(data: QuestionAnnotationData): Promise<number> {
    return invoke<number>('create_question_annotation', {
      questionId: data.question_id,
      selectionText: data.selection_text,
      selectionStart: data.selection_start,
      selectionEnd: data.selection_end,
      question: data.question,
      answer: data.answer,
    });
  },

  async getQuestionAnnotations(questionId: number): Promise<QuestionAnnotation[]> {
    const raw = await invoke<any[]>('get_question_annotations', { questionId });
    return raw.map(mapQuestionAnnotation);
  },

  async deleteQuestionAnnotation(id: number): Promise<void> {
    return invoke<void>('delete_question_annotation', { id });
  },

  // 题目图片上传
  async uploadQuestionImage(imageData: string, extension: string): Promise<string> {
    return invoke<string>('upload_question_image', { imageData, extension });
  },
};
