import { Fragment } from "react";

const INLINE_TOKEN_REGEX = /(\*\*[^*\n]+\*\*|`[^`\n]+`|_\[[^\]\n]+\]_)/g;

function renderInlineNodes(text, keyPrefix) {
  const str = String(text ?? "");
  if (!str) return null;

  const parts = str.split(INLINE_TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    const key = `${keyPrefix}-in-${idx}`;

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={key} className="ai-prose__code">
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith("_[") && part.endsWith("]_") && part.length > 4) {
      return <em key={key}>{part.slice(1, -1)}</em>;
    }

    return <Fragment key={key}>{part}</Fragment>;
  });
}

/**
 * Hiển thị văn bản luận giải Markdown rút gọn bằng React JSX thuần.
 * Chống XSS tuyệt đối (mọi chuỗi HTML lạ đều được React tự động escape thành text node).
 */
export function AiFormattedText({ text = "" }) {
  const normalized = String(text ?? "").replace(/\r\n/g, "\n").trim();
  if (!normalized) return null;

  const lines = normalized.split("\n");
  const blocks = [];
  let pendingBullets = [];
  let pendingOrdered = [];

  const flushLists = () => {
    if (pendingBullets.length > 0) {
      const items = pendingBullets;
      pendingBullets = [];
      blocks.push({ type: "ul", items });
    }
    if (pendingOrdered.length > 0) {
      const items = pendingOrdered;
      pendingOrdered = [];
      blocks.push({ type: "ol", items });
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushLists();
      continue;
    }

    if (/^-{3,}$/.test(line)) {
      flushLists();
      blocks.push({ type: "hr" });
      continue;
    }

    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushLists();
      blocks.push({ type: "heading", content: headingMatch[1].trim() });
      continue;
    }

    const quoteMatch = line.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      flushLists();
      blocks.push({ type: "quote", content: quoteMatch[1].trim() });
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      if (pendingOrdered.length > 0) flushLists();
      pendingBullets.push(bulletMatch[1].trim());
      continue;
    }

    const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (pendingBullets.length > 0) flushLists();
      pendingOrdered.push(orderedMatch[1].trim());
      continue;
    }

    flushLists();
    blocks.push({ type: "para", content: line });
  }

  flushLists();

  return (
    <div className="ai-prose">
      {blocks.map((block, bIdx) => {
        const bKey = `b-${bIdx}`;

        if (block.type === "hr") {
          return <hr key={bKey} className="ai-prose__divider" />;
        }

        if (block.type === "heading") {
          return (
            <h4 key={bKey} className="ai-prose__heading">
              {renderInlineNodes(block.content, bKey)}
            </h4>
          );
        }

        if (block.type === "quote") {
          return (
            <blockquote key={bKey} className="ai-prose__quote">
              {renderInlineNodes(block.content, bKey)}
            </blockquote>
          );
        }

        if (block.type === "ul") {
          return (
            <ul key={bKey} className="ai-prose__list">
              {block.items.map((item, iIdx) => (
                <li key={`${bKey}-li-${iIdx}`}>{renderInlineNodes(item, `${bKey}-${iIdx}`)}</li>
              ))}
            </ul>
          );
        }

        if (block.type === "ol") {
          return (
            <ol key={bKey} className="ai-prose__list ai-prose__list--ordered">
              {block.items.map((item, iIdx) => (
                <li key={`${bKey}-oli-${iIdx}`}>{renderInlineNodes(item, `${bKey}-${iIdx}`)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={bKey} className="ai-prose__para">
            {renderInlineNodes(block.content, bKey)}
          </p>
        );
      })}
    </div>
  );
}

export default AiFormattedText;
