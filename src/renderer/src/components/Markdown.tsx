import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Nội dung conversation không đáng tin: react-markdown không chạy HTML thô,
 * link chỉ hiện chữ và địa chỉ, ảnh không được tải.
 */
export const Markdown = memo(function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <span className="text-primary underline" title={href}>
              {children}
            </span>
          ),
          img: ({ alt }) => (
            <span className="text-muted-foreground">[ảnh: {alt || 'không có mô tả'}]</span>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
