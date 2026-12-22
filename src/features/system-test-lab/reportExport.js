/**
 * System Test Lab - Report Export
 * Export test results as JSON or Markdown.
 */

import { brand } from '../../branding/brand';
import { formatDuration } from './testUtils';

export function exportJsonReport(summary, categories, tests) {
  return JSON.stringify(
    {
      summary: {
        total: summary.total,
        passed: summary.passed,
        failed: summary.failed,
        skipped: summary.skipped,
        cleanupFailures: summary.cleanupFailures,
        duration: summary.duration,
        timestamp: new Date().toISOString(),
      },
      categories,
      tests: tests.map((t) => ({
        id: t.id,
        name: t.name,
        category: t.category,
        status: t.status,
        duration: t.duration,
        message: t.message,
        error: t.error,
      })),
    },
    null,
    2
  );
}

export function exportMarkdownReport(summary, categories, tests) {
  const lines = [
    `# ${brand.name} System Test Lab Report`,
    '',
    `Generated: ${new Date().toISOString()}`,
    '',
    '## Summary',
    '',
    `- **Total**: ${summary.total}`,
    `- **Passed**: ${summary.passed}`,
    `- **Failed**: ${summary.failed}`,
    `- **Skipped**: ${summary.skipped}`,
    `- **Cleanup Failures**: ${summary.cleanupFailures}`,
    `- **Duration**: ${formatDuration(summary.duration)}`,
    '',
    '## Categories',
    '',
  ];
  for (const cat of categories) {
    lines.push(`### ${cat.name}`);
    lines.push(`- Tests: ${cat.testCount}, Passed: ${cat.passed}, Failed: ${cat.failed}, Skipped: ${cat.skipped}`);
    lines.push('');
  }
  lines.push('## Failed Tests');
  lines.push('');
  const failed = tests.filter((t) => t.status === 'failed');
  for (const t of failed) {
    lines.push(`- **${t.name}** (${t.category}): ${t.message || t.error || 'Unknown error'}`);
  }
  lines.push('');
  lines.push('## All Tests');
  lines.push('');
  for (const t of tests) {
    const icon = t.status === 'passed' ? '✅' : t.status === 'failed' ? '❌' : t.status === 'skipped' ? '⏭️' : '⏳';
    lines.push(`- ${icon} ${t.name} (${t.category}): ${t.status} ${t.duration != null ? `(${formatDuration(t.duration)})` : ''}`);
  }
  return lines.join('\n');
}

export function getFailedTestList(tests) {
  return tests
    .filter((t) => t.status === 'failed')
    .map((t) => `${t.category}: ${t.name}`)
    .join('\n');
}
