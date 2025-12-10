// AI工具相关的类型定义

export interface Template {
  id: number;
  name: string;
  content: string;
  created_at: number;
  updated_at: number;
}

export interface TemplateData {
  name: string;
  content: string;
}

export interface ToolPage {
  id: number;
  name: string;
  template_ids: number[];
  created_at: number;
  updated_at: number;
}

export interface ToolPageData {
  name: string;
  template_ids: number[];
}
