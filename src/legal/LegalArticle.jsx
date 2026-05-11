import React from 'react';

const EMAIL_RE = /support@thinklytics\.com|privacy@thinklytics\.com/gi;

/**
 * @param {string} text
 * @returns {React.ReactNode[]}
 */
export function linkifyEmails(text) {
  if (!text) return [];
  const nodes = [];
  let last = 0;
  let m;
  const re = new RegExp(EMAIL_RE.source, EMAIL_RE.flags);
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) {
      nodes.push(text.slice(last, m.index));
    }
    const email = m[0].toLowerCase();
    nodes.push(
      <a
        key={`${m.index}-${email}`}
        href={`mailto:${email}`}
        className="text-[color:var(--accent)] underline underline-offset-2 hover:opacity-90"
      >
        {email}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) {
    nodes.push(text.slice(last));
  }
  return nodes;
}

/**
 * @param {{ type?: string, text?: string, items?: string[] }} block
 * @param {number} index
 */
function LegalBlock({ block, index }) {
  const t = block.type || 'p';
  if (t === 'h4') {
    return (
      <h4
        key={index}
        className="text-base font-semibold homepage-text-primary mt-6 mb-2 first:mt-0"
        style={{ fontFamily: 'var(--font-ui)' }}
      >
        {block.text}
      </h4>
    );
  }
  if (t === 'ul' && block.items?.length) {
    return (
      <ul key={index} className="list-disc pl-6 space-y-2 my-4 homepage-text-secondary text-[15px]">
        {block.items.map((item, j) => (
          <li key={j} className="leading-relaxed">
            {linkifyEmails(item)}
          </li>
        ))}
      </ul>
    );
  }
  if (t === 'ol' && block.items?.length) {
    return (
      <ol key={index} className="list-decimal pl-6 space-y-2 my-4 homepage-text-secondary text-[15px]">
        {block.items.map((item, j) => (
          <li key={j} className="leading-relaxed">
            {linkifyEmails(item)}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <p key={index} className="leading-relaxed homepage-text-secondary text-[15px] mt-4 first:mt-0">
      {linkifyEmails(block.text || '')}
    </p>
  );
}

/** @param {{ title: string, blocks: object[] }} sections */
export function LegalSections({ sections }) {
  return (
    <div className="space-y-10">
      {sections.map((section) => (
        <section key={section.title}>
          <h2
            className="text-xl sm:text-2xl mb-3 homepage-text-primary"
            style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}
          >
            {section.title}
          </h2>
          <div className="max-w-none">
            {section.blocks.map((block, i) => (
              <LegalBlock key={i} block={block} index={i} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
