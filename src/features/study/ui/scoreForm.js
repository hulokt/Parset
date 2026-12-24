// What the single and the several-file forms share.
import { DOMAINS } from '../taxonomy';

export const PROBLEMS = {
  empty: 'This file is empty. Choose another one.', not_pdf: 'This is not a PDF. Download your report as a PDF and choose that file.', too_large: 'This file is over 10 MB. Download the report again, or enter your scores.',
  too_many_pages: 'This file has more pages than a score report. Choose the report on its own.', password: 'This PDF is locked with a password. Save an unlocked copy, or enter your scores.',
  damaged: 'This file could not be opened. Download it again, or enter your scores.', no_text: 'This looks like a scan or a photo, so there is no text to read. You can enter your scores instead.',
  not_report: 'We could not find SAT scores in this file. Check that it is your score report, or enter your scores.', several: 'This file has more than one report. Choose a file with a single report.',
  timeout: 'This file took too long to read. You can enter your scores instead.',
};
export const text = value => value == null ? '' : String(value);
export const fromParsed = parsed => ({ kind: parsed.kind, assessment: parsed.assessment, test_date: parsed.date.value ?? '', total: text(parsed.total.value), reading: text(parsed.reading.value), math: text(parsed.math.value), domains: Object.fromEntries(DOMAINS.map(domain => [domain.name, parsed.domains[domain.name].band]).filter(([, band]) => band)) });
