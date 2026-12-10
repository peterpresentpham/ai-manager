import { t } from '../../../shared/i18n';
import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Conversation content is untrusted: react-markdown does not run raw HTML,
 * links are shown as text and address, and images are not loaded.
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
            <span className="text-muted-foreground">
              [{t('ảnh', 'image')}: {alt || t('không có mô tả', 'no description')}]
            </span>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
});
