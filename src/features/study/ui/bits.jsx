// Small shared pieces of the study pages.
import { MATH } from '../taxonomy';
import { bandLabel } from '../report/parse';
import './study.css';

export const KINDS = { diagnostic: 'Starting check', targeted: 'Focus', breadth: 'Coverage', review: 'Review', checkpoint: 'Checkpoint', light: 'Light review', practice_test: 'Practice test' };
/** What each part of a plan is for. */
export const PHASES = {
  foundation: { title: 'Build the basics', about: 'Find out where you stand, then work through the skills that need the most help.' },
  strengthen: { title: 'Strengthen and mix', about: 'Skills come back with harder questions, and mistakes return until they stick.' },
  practice: { title: 'Practice like test day', about: 'Full practice tests, timed sets, and review of whatever they show.' },
  final: { title: 'Light review', about: 'Short, familiar sessions, so you arrive rested.' },
};
export const plural = (value, word) => `${value.toLocaleString()} ${word}${value === 1 ? '' : 's'}`;
export const hours = minutes => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
export const longDay = day => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
export const shortDay = (day, options = { month: 'short', day: 'numeric' }) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { ...options, timeZone: 'UTC' });
export const toneOf = section => section === MATH ? 'math' : section ? 'reading' : 'both';
export const reportName = report => `${report.assessment}${report.kind === 'practice' ? ' practice test' : ''}`;

/** Seven steps, as on the report. A position on a scale, not a percentage. */
export function BandBar({ domain, band, assessment }) {
  return <span className="band-bar" role="img" aria-label={bandLabel(domain, band, assessment)}>{Array.from({ length: 7 }, (_, index) => <i key={index} data-on={index < band || undefined} />)}</span>;
}

