export interface Article {
  id: number;
  title: string;
  content: string;
  created_at: number;
  updated_at: number;
}

export interface ArticleData {
  title: string;
  content: string;
}

export interface Annotation {
  id: number;
  article_id: number;
  selection_text: string;
  selection_start: number;
  selection_end: number;
  question: string;
  answer: string;
  created_at: number;
  updated_at: number;
}

export interface AnnotationData {
  article_id: number;
  selection_text: string;
  selection_start: number;
  selection_end: number;
  question: string;
  answer: string;
}
