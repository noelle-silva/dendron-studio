export interface QuestionBank {
  id: number;
  title: string;
  description: string | null;
  created_at: number;
  updated_at: number;
}

export interface QuestionBankData {
  title: string;
  description?: string | null;
}

export interface Question {
  id: number;
  bank_id: number;
  content: string;
  metadata: string | null;
  created_at: number;
  updated_at: number;
}

export interface QuestionData {
  bank_id: number;
  content: string;
  metadata?: string | null;
}

export interface QuestionAnnotation {
  id: number;
  question_id: number;
  selection_text: string;
  selection_start: number;
  selection_end: number;
  question: string;
  answer: string;
  created_at: number;
  updated_at: number;
}

export interface QuestionAnnotationData {
  question_id: number;
  selection_text: string;
  selection_start: number;
  selection_end: number;
  question: string;
  answer: string;
}
