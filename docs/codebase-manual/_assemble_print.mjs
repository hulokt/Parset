import fs from 'fs';
import path from 'path';

const base = 'docs/codebase-manual';
const commit = '1856096f07796206abffd95c440148055fe25aca';
const date = '2026-07-12';
const files = [
  '01_DISCOVERY_PLAN.md',
  '02_REPOSITORY_INVENTORY.md',
  '03_TECHNOLOGY_STACK.md',
  '04_APPLICATION_STARTUP.md',
  '05_SYSTEM_ARCHITECTURE.md',
  '06_ROUTES_AND_ENTRY_POINTS.md',
  '07_DATABASE_AND_STORAGE.md',
  '08_FEATURE_CATALOG.md',
  '09_FEATURE_WALKTHROUGHS.md',
  '10_AUTHENTICATION_AND_SECURITY.md',
  '11_STATE_CACHING_AND_SYNCHRONIZATION.md',
  '12_EXTERNAL_SERVICES.md',
  '13_BUILD_TEST_AND_DEPLOYMENT.md',
  '14_DEBUGGING_GUIDE.md',
  '15_DEVELOPER_LESSONS.md',
  '16_HOW_TO_CHANGE_THE_CODEBASE.md',
  '17_RISK_MAP.md',
  '18_GLOSSARY.md',
  '19_CODE_REFERENCE.md',
  'UNCERTAIN_FINDINGS.md',
  '20_VERIFICATION_REPORT.md',
];

const pageBreak = '\n\n<div class="page-break"></div>\n\n---\n\n';

let md = '# Parset Codebase Onboarding Manual\n\n';
md += '**Product:** Parset (repository: SatLog)\n';
md += `**Generation date:** ${date}  \n`;
md += `**Git commit:** \`${commit}\`  \n`;
md += '**Documentation scope:** Full repository + read-only Supabase inspection; documentation files only under docs/codebase-manual/  \n';
md += '**Verification status:** Build succeeded; no unit tests found. See Verification Report.\n\n';
md += '## Table of contents\n\n';
files.forEach((f, i) => {
  md += `${i + 1}. ${f.replace(/\.md$/, '').replace(/_/g, ' ')}\n`;
});
md += '\n';

for (const f of files) {
  const body = fs.readFileSync(path.join(base, f), 'utf8');
  md += pageBreak + body.trim() + '\n';
}
fs.writeFileSync(path.join(base, 'COMPLETE_CODEBASE_MANUAL.md'), md);
console.log('Wrote COMPLETE_CODEBASE_MANUAL.md bytes', md.length);

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(t) {
  let s = escapeHtml(t);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
  return s;
}

function mdToHtml(src) {
  const lines = src.split(/\r?\n/);
  let html = '';
  let inCode = false;
  let inUl = false;
  let inOl = false;
  let inTable = false;

  const closeLists = () => {
    if (inUl) {
      html += '</ul>';
      inUl = false;
    }
    if (inOl) {
      html += '</ol>';
      inOl = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      html += '</tbody></table>';
      inTable = false;
    }
  };

  for (const line of lines) {
    if (line.startsWith('```')) {
      closeLists();
      closeTable();
      if (!inCode) {
        inCode = true;
        html += '<pre><code>';
      } else {
        inCode = false;
        html += '</code></pre>\n';
      }
      continue;
    }
    if (inCode) {
      html += escapeHtml(line) + '\n';
      continue;
    }
    if (line.includes('page-break')) {
      closeLists();
      closeTable();
      html += '<div class="page-break"></div>\n';
      continue;
    }
    if (/^---+$/.test(line.trim())) {
      closeLists();
      closeTable();
      html += '<hr/>\n';
      continue;
    }
    if (line.trim().startsWith('|')) {
      closeLists();
      const cells = line.split('|').slice(1, -1).map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      if (!inTable) {
        inTable = true;
        html +=
          '<table><thead><tr>' +
          cells.map((c) => '<th>' + inline(c) + '</th>').join('') +
          '</tr></thead><tbody>';
      } else {
        html +=
          '<tr>' + cells.map((c) => '<td>' + inline(c) + '</td>').join('') + '</tr>';
      }
      continue;
    } else {
      closeTable();
    }

    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      closeLists();
      const level = h[1].length;
      html += `<h${level}>` + inline(h[2]) + `</h${level}>\n`;
      continue;
    }
    const ul = line.match(/^[-*]\s+(.*)$/);
    if (ul) {
      if (inOl) {
        html += '</ol>';
        inOl = false;
      }
      if (!inUl) {
        html += '<ul>';
        inUl = true;
      }
      html += '<li>' + inline(ul[1]) + '</li>';
      continue;
    }
    const ol = line.match(/^\d+\.\s+(.*)$/);
    if (ol) {
      if (inUl) {
        html += '</ul>';
        inUl = false;
      }
      if (!inOl) {
        html += '<ol>';
        inOl = true;
      }
      html += '<li>' + inline(ol[1]) + '</li>';
      continue;
    }
    closeLists();
    if (!line.trim()) {
      html += '\n';
      continue;
    }
    html += '<p>' + inline(line) + '</p>\n';
  }
  closeLists();
  closeTable();
  return html;
}

const fullMd = fs.readFileSync(path.join(base, 'COMPLETE_CODEBASE_MANUAL.md'), 'utf8');
const bodyHtml = mdToHtml(fullMd);
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Parset Codebase Onboarding Manual</title>
<style>
  @page { size: letter; margin: 0.75in; }
  @media print {
    .page-break { page-break-before: always; }
    a[href]::after { content: " (" attr(href) ")"; font-size: 0.85em; color: #333; }
    thead { display: table-header-group; }
    tr, pre, table { page-break-inside: avoid; }
    h1 + table { page-break-inside: auto; }
  }
  body {
    font-family: Georgia, "Times New Roman", serif;
    font-size: 11pt;
    line-height: 1.45;
    color: #111;
    background: #fff;
    max-width: 8.5in;
    margin: 0 auto;
    padding: 0.75in;
  }
  h1,h2,h3,h4 {
    font-family: Arial, Helvetica, sans-serif;
    color: #000;
    page-break-after: avoid;
  }
  h1 { font-size: 22pt; border-bottom: 2px solid #000; padding-bottom: 0.2em; }
  h2 { font-size: 16pt; margin-top: 1.4em; }
  h3 { font-size: 13pt; }
  code, pre {
    font-family: Consolas, "Courier New", monospace;
    font-size: 9pt;
  }
  code { background: #f0f0f0; padding: 0.05em 0.25em; }
  pre {
    background: #f5f5f5;
    border: 1px solid #ccc;
    padding: 0.6em;
    overflow-x: auto;
    white-space: pre-wrap;
    word-break: break-word;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 0.8em 0;
    font-size: 9.5pt;
  }
  th, td {
    border: 1px solid #333;
    padding: 0.35em 0.45em;
    vertical-align: top;
    text-align: left;
  }
  th { background: #e8e8e8; }
  a { color: #000; text-decoration: underline; }
  hr { border: none; border-top: 1px solid #999; margin: 1.5em 0; }
  .page-break { break-before: page; page-break-before: always; height: 0; }
  ul, ol { margin: 0.4em 0 0.8em 1.4em; }
  p { margin: 0.5em 0; }
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;

fs.mkdirSync(path.join(base, 'print'), { recursive: true });
fs.writeFileSync(path.join(base, 'print', 'COMPLETE_CODEBASE_MANUAL.html'), html);
console.log('Wrote HTML bytes', html.length);
