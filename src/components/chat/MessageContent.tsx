// AI消息内容渲染组件 - 支持Markdown、代码高亮、Mermaid图表、LaTeX公式等
import { useEffect, useRef, useMemo, memo } from 'react';
import { marked } from 'marked';
import mermaid from 'mermaid';
import DOMPurify from 'dompurify';
import katex from 'katex';

// 配置marked
marked.setOptions({
  breaks: true,
  gfm: true,
} as any);

// 初始化Mermaid
mermaid.initialize({
  startOnLoad: false,
  theme: 'default',
  securityLevel: 'loose',
});

// 在markdown解析前预处理LaTeX公式
function preprocessLatex(text: string): string {
  const parts: string[] = [];
  let lastIndex = 0;

  // 先匹配块级公式 $$...$$ (严格匹配,中间不能有$)
  const displayRegex = /\$\$([^\$]+?)\$\$/g;
  let match;
  const displayMatches: Array<{ start: number; end: number; latex: string }> = [];

  while ((match = displayRegex.exec(text)) !== null) {
    displayMatches.push({
      start: match.index,
      end: match.index + match[0].length,
      latex: match[1].trim(),
    });
  }

  // 再匹配行内公式 $...$,但要避开已经匹配的块级公式
  const inlineRegex = /\$([^\$\n]+?)\$/g;
  const inlineMatches: Array<{ start: number; end: number; latex: string }> = [];

  while ((match = inlineRegex.exec(text)) !== null) {
    const matchStart = match.index;
    const matchEnd = match.index + match[0].length;

    // 检查是否与块级公式重叠
    const overlaps = displayMatches.some(
      dm => (matchStart >= dm.start && matchStart < dm.end) ||
            (matchEnd > dm.start && matchEnd <= dm.end)
    );

    if (!overlaps) {
      inlineMatches.push({
        start: matchStart,
        end: matchEnd,
        latex: match[1].trim(),
      });
    }
  }

  // 合并所有匹配并排序
  const allMatches = [
    ...displayMatches.map(m => ({ ...m, display: true })),
    ...inlineMatches.map(m => ({ ...m, display: false })),
  ].sort((a, b) => a.start - b.start);

  // 构建最终字符串,将LaTeX替换为占位符
  const latexPlaceholders: { placeholder: string; html: string }[] = [];

  allMatches.forEach((m, index) => {
    if (m.start > lastIndex) {
      parts.push(text.substring(lastIndex, m.start));
    }

    try {
      const rendered = katex.renderToString(m.latex, {
        displayMode: m.display,
        throwOnError: false,
      });
      const placeholder = `◆LATEX◆${index}◆`;
      latexPlaceholders.push({ placeholder, html: rendered });
      parts.push(placeholder);
    } catch (error) {
      console.error('KaTeX render error:', error);
      parts.push(m.display ? `$$${m.latex}$$` : `$${m.latex}$`);
    }

    lastIndex = m.end;
  });

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  let result = parts.join('');

  // 恢复LaTeX占位符为实际的HTML
  latexPlaceholders.forEach(({ placeholder, html }) => {
    const escapedPlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escapedPlaceholder, 'g'), html);
  });

  return result;
}

interface MessageContentProps {
  content: string;
  role: 'user' | 'assistant' | 'error';
  fontSize?: number;
  isStreaming?: boolean; // 新增：标记是否正在流式传输
}

export const MessageContent = memo(({ content, role: _role, fontSize, isStreaming = false }: MessageContentProps) => {
  const contentRef = useRef<HTMLDivElement>(null);

  // 流式传输时的轻量渲染（仅基本处理）
  const streamingHtml = useMemo(() => {
    if (!isStreaming) return null;

    // 仅做基本转义和换行处理
    const escaped = content
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/\n/g, '<br>');

    return escaped;
  }, [content, isStreaming]);

  // 完整渲染（仅在非流式传输时执行）
  const shouldProcessFullContent = !isStreaming;

  useEffect(() => {
    if (!contentRef.current) return;

    // 流式传输时只显示纯文本
    if (isStreaming && streamingHtml) {
      contentRef.current.innerHTML = streamingHtml;
      return;
    }

    // 非流式传输时执行完整的 Markdown 解析
    if (!shouldProcessFullContent) return;

    // 处理内容
    const processContent = async () => {
      try {
        // 0. 移除HTML标签前的缩进,防止Markdown解析器误认为是缩进代码块
        let processedContent = content.split('\n').map(line => {
          // 如果行首有空格,且紧跟HTML标签(如 <p>, <div>, <img> 等),移除前导空格
          if (/^\s+<[a-zA-Z!]/.test(line)) {
            return line.trimStart();
          }
          return line;
        }).join('\n');

        // 1. 预处理LaTeX公式
        processedContent = preprocessLatex(processedContent);

        // 2. 预处理Mermaid代码块
        const mermaidBlocks: { placeholder: string; code: string }[] = [];
        processedContent = processedContent.replace(
          /```(?:mermaid|flowchart|graph)\n([\s\S]*?)```/g,
          (_match, code) => {
            const placeholder = `◆MERMAID◆${mermaidBlocks.length}◆`;
            mermaidBlocks.push({ placeholder, code: code.trim() });
            return placeholder;
          }
        );

        // 3. 解析Markdown
        const rawHtml = marked.parse(processedContent) as string;

        // 4. 恢复Mermaid占位符为实际的mermaid div
        let finalHtml = rawHtml;
        mermaidBlocks.forEach(({ placeholder, code }) => {
          const escapedPlaceholder = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          finalHtml = finalHtml.replace(
            new RegExp(escapedPlaceholder, 'g'),
            `<div class="mermaid">${code}</div>`
          );
        });

        // 5. 清理HTML防止XSS (允许KaTeX和Mermaid所需的标签)
        const cleanHtml = DOMPurify.sanitize(finalHtml, {
          ADD_TAGS: ['iframe', 'annotation', 'semantics', 'mtext', 'mn', 'mo', 'mi', 'mspace', 'mrow', 'ms', 'mprescripts', 'mmultiscripts', 'mfrac', 'msqrt', 'mroot', 'mtable', 'mtr', 'mtd', 'mlabeledtr', 'munder', 'mover', 'munderover', 'msub', 'msup', 'msubsup'],
          ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling', 'aria-hidden', 'focusable', 'role', 'xmlns', 'encoding', 'definitionurl'],
          ALLOW_DATA_ATTR: true,
        });

        // 6. 设置到DOM
        if (contentRef.current) {
          contentRef.current.innerHTML = cleanHtml;

          // 7. 渲染Mermaid图表
          const mermaidElements = contentRef.current.querySelectorAll('.mermaid');
          if (mermaidElements.length > 0) {
            try {
              await mermaid.run({ nodes: Array.from(mermaidElements) as HTMLElement[] });
            } catch (error) {
              console.error('Mermaid render error:', error);
            }
          }

          // 8. 为代码块添加复制按钮
          contentRef.current.querySelectorAll('pre code').forEach((block) => {
            const pre = block.parentElement;
            if (pre && !pre.querySelector('.copy-button')) {
              const button = document.createElement('button');
              button.className = 'copy-button';
              button.textContent = '复制';
              button.onclick = () => {
                navigator.clipboard.writeText(block.textContent || '');
                button.textContent = '已复制!';
                setTimeout(() => {
                  button.textContent = '复制';
                }, 2000);
              };
              pre.style.position = 'relative';
              pre.appendChild(button);
            }
          });
        }
      } catch (error) {
        console.error('Content processing error:', error);
        if (contentRef.current) {
          contentRef.current.textContent = content;
        }
      }
    };

    processContent();
  }, [content, isStreaming, streamingHtml, shouldProcessFullContent]);

  return (
    <div
      ref={contentRef}
      className="message-content"
      style={{ fontSize: fontSize ? `${fontSize}px` : undefined }}
    />
  );
}, (prevProps, nextProps) => {
  // 自定义比较：仅内容或流式状态变化时重新渲染
  return (
    prevProps.content === nextProps.content &&
    prevProps.isStreaming === nextProps.isStreaming &&
    prevProps.fontSize === nextProps.fontSize
  );
});
