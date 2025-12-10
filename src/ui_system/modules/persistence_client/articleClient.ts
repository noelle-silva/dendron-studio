import { invoke } from '@/ui_system/services/tauri';
import type { Article, ArticleData, Annotation, AnnotationData } from './articleTypes';

function mapArticle(raw: any): Article {
  return {
    id: raw.id,
    title: raw.title,
    content: raw.content,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

function mapAnnotation(raw: any): Annotation {
  return {
    id: raw.id,
    article_id: raw.article_id,
    selection_text: raw.selection_text,
    selection_start: raw.selection_start,
    selection_end: raw.selection_end,
    question: raw.question,
    answer: raw.answer,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export const articleClient = {
  async getArticles(): Promise<Article[]> {
    const raw = await invoke<any[]>('get_articles', {});
    return raw.map(mapArticle);
  },

  async getArticle(id: number): Promise<Article> {
    const raw = await invoke<any>('get_article', { id });
    return mapArticle(raw);
  },

  async createArticle(data: ArticleData): Promise<number> {
    return invoke<number>('create_article', {
      title: data.title,
      content: data.content,
    });
  },

  async updateArticle(id: number, data: Partial<ArticleData>): Promise<void> {
    return invoke<void>('update_article', {
      id,
      title: data.title,
      content: data.content,
    });
  },

  async deleteArticle(id: number): Promise<void> {
    return invoke<void>('delete_article', { id });
  },

  async createAnnotation(data: AnnotationData): Promise<number> {
    return invoke<number>('create_annotation', {
      articleId: data.article_id,
      selectionText: data.selection_text,
      selectionStart: data.selection_start,
      selectionEnd: data.selection_end,
      question: data.question,
      answer: data.answer,
    });
  },

  async getAnnotations(articleId: number): Promise<Annotation[]> {
    const raw = await invoke<any[]>('get_annotations', { articleId });
    return raw.map(mapAnnotation);
  },

  async deleteAnnotation(id: number): Promise<void> {
    return invoke<void>('delete_annotation', { id });
  },
};
