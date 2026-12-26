interface BodyBlock {
  type: 'quote' | 'text';
  lines: string[];
}

function parseBodyBlocks(body: string): BodyBlock[] {
  const rawLines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks: BodyBlock[] = [];

  for (const line of rawLines) {
    const isQuote = line.startsWith('>');
    const type: BodyBlock['type'] = isQuote ? 'quote' : 'text';
    const content = isQuote ? line.replace(/^>\s?/, '') : line;

    const last = blocks[blocks.length - 1];
    if (last && last.type === type) {
      last.lines.push(content);
    } else {
      blocks.push({ type, lines: [content] });
    }
  }

  return blocks;
}

export function FormattedBody({ body }: { body: string }) {
  const blocks = parseBodyBlocks(body);

  return (
    <div className="space-y-3 text-[15px] leading-[1.65] text-[var(--color-ink)] max-w-[70ch] break-words">
      {blocks.map((block, index) => {
        const text = block.lines.join('\n').trim();
        if (!text) {
          return null;
        }
        if (block.type === 'quote') {
          return (
            <blockquote
              key={index}
              className="m-0 bg-[var(--color-row-alt)] border border-[var(--color-line-soft)] rounded-[2px] px-3.5 py-2.5 text-[14px] text-[var(--color-ink-muted)] whitespace-pre-wrap"
            >
              {text}
            </blockquote>
          );
        }
        return (
          <p key={index} className="m-0 whitespace-pre-wrap">
            {block.lines.join('\n').replace(/^\n+|\n+$/g, '')}
          </p>
        );
      })}
    </div>
  );
}
