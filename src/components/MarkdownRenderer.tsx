import React from 'react';
import { parseMarkdownBlocks, type InlineSegment } from '../utils/editorial.ts';

function renderInline(segments: InlineSegment[], keyPrefix: string): React.ReactNode[] {
  return segments.map((seg, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (seg.type) {
      case 'bold':
        return (
          <strong key={key} className="font-semibold text-[#1C1917] dark:text-[#F2EDE4]">
            {seg.text}
          </strong>
        );
      case 'italic':
        return (
          <em key={key} className="italic">
            {seg.text}
          </em>
        );
      case 'code':
        return (
          <code
            key={key}
            className="font-mono text-sm px-1.5 py-0.5 bg-[#F3EFE7] text-[#7A1E24] rounded-sm dark:bg-[#24201C] dark:text-[#E58D93]"
          >
            {seg.text}
          </code>
        );
      case 'link':
        return (
          <a
            key={key}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[#7A1E24]/50 underline-offset-4 hover:text-[#7A1E24] dark:hover:text-[#C45158]"
          >
            {seg.text}
          </a>
        );
      default:
        return <React.Fragment key={key}>{seg.text}</React.Fragment>;
    }
  });
}

interface MarkdownRendererProps {
  content: string;
  useDropCap?: boolean;
}

export function MarkdownRenderer({ content, useDropCap = true }: MarkdownRendererProps) {
  const blocks = parseMarkdownBlocks(content);
  let firstParagraphSeen = false;

  return (
    <div className="space-y-6 text-[17px] leading-[1.85] text-[#292524] dark:text-[#E7E2D8]">
      {blocks.map((block, index) => {
        if (block.type === 'heading2') {
          return (
            <h2
              key={index}
              className="pt-6 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight dark:text-[#F2EDE4]"
            >
              {renderInline(block.segments, `h2-${index}`)}
            </h2>
          );
        }

        if (block.type === 'heading3') {
          return (
            <h3
              key={index}
              className="pt-4 font-serif text-xl sm:text-2xl font-semibold text-[#1C1917] dark:text-[#F2EDE4]"
            >
              {renderInline(block.segments, `h3-${index}`)}
            </h3>
          );
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={index}
              className="my-8 border-y border-[#D6CEBE] py-6 px-2 font-serif italic text-xl sm:text-2xl leading-relaxed text-[#1C1917] dark:border-[#3A332C] dark:text-[#F2EDE4]"
            >
              {renderInline(block.segments, `bq-${index}`)}
            </blockquote>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={index}
              className={`space-y-2.5 pl-6 ${
                block.ordered ? 'list-decimal' : 'list-disc'
              } marker:text-[#7A1E24] dark:marker:text-[#C45158]`}
            >
              {block.items.map((itemSegments, itemIdx) => (
                <li key={itemIdx} className="pl-1">
                  {renderInline(itemSegments, `li-${index}-${itemIdx}`)}
                </li>
              ))}
            </ListTag>
          );
        }

        if (block.type === 'hr') {
          return (
            <div key={index} className="py-4 flex items-center justify-center gap-4" aria-hidden="true">
              <span className="h-px w-12 bg-[#D6CEBE] dark:bg-[#3A332C]" />
              <span className="font-serif text-sm text-[#7A1E24] dark:text-[#C45158]">§</span>
              <span className="h-px w-12 bg-[#D6CEBE] dark:bg-[#3A332C]" />
            </div>
          );
        }

        const isOpeningParagraph = useDropCap && !firstParagraphSeen;
        firstParagraphSeen = true;

        return (
          <p
            key={index}
            className={
              isOpeningParagraph
                ? 'first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:leading-none first-letter:text-[#7A1E24] dark:first-letter:text-[#C45158]'
                : undefined
            }
          >
            {renderInline(block.segments, `p-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
