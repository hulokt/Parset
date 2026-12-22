import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ActivityGrid, PaceRange, QuestionTimeline, StackedOutcomeBars, TimeDonut, ZoneTrackList } from './index';
import { axisTicks, timeTicks } from './chartUtils';
import { outcomePeriods, timeByDifficulty } from '../../features/analytics/studyPerformance';

const day = value => value.slice(0, 10);
const rows = [
  { activity_at: '2026-12-01T10:00:00Z', outcome: 'correct', difficulty: 'Hard', active_seconds: 90 },
  { activity_at: '2026-12-02T10:00:00Z', outcome: 'incorrect', difficulty: 'Easy', active_seconds: 30 },
];
const periods = outcomePeriods(rows, day, '2026-12-01', '2026-12-21');

describe('chart kit', () => {
  it('shows bars after the loading state is replaced', () => {
    const { container, rerender } = render(<StackedOutcomeBars periods={[]} loading />);
    rerender(<StackedOutcomeBars periods={periods} />);
    expect(container.querySelector('.pc-bars')).toHaveAttribute('data-seen', 'true');
  });
  it('describes marks in text and explains them on keyboard focus', () => {
    render(<StackedOutcomeBars periods={periods} />);
    const mark = screen.getByRole('img', { name: /1 correct, 1 incorrect/ });
    fireEvent.focus(mark);
    expect(screen.getByText('Correct, hard')).toBeInTheDocument();
    fireEvent.keyDown(mark, { key: 'Escape' });
    expect(screen.queryByText('Correct, hard')).toBeNull();
  });
  it('keeps one tab stop and moves with the arrow keys', () => {
    render(<StackedOutcomeBars periods={periods} />);
    const marks = screen.getAllByRole('img');
    expect(marks.filter(mark => mark.tabIndex === 0)).toHaveLength(1);
    marks[0].focus();
    fireEvent.keyDown(marks[0], { key: 'ArrowRight' });
    expect(marks[1]).toHaveFocus();
  });
  it('keeps its shape with nothing to show', () => {
    render(<><StackedOutcomeBars periods={[]} emptyText="No answers" /><PaceRange periods={periods.map(period => ({ ...period, timing: null }))} emptyText="No times" /><TimeDonut {...timeByDifficulty([])} /><ActivityGrid today="2026-12-21" /></>);
    expect(screen.getByText('No answers')).toBeInTheDocument();
    expect(screen.getByText('No times')).toBeInTheDocument();
    expect(screen.getByText('No timing recorded')).toBeInTheDocument();
  });
  it('opens the skills of a topic in place', () => {
    render(<ZoneTrackList items={[{ name: 'Algebra', value: 60, children: [{ name: 'Linear functions', value: 50 }] }]} />);
    fireEvent.click(screen.getByRole('button', { name: /Algebra/ }));
    expect(screen.getByText('Linear functions')).toBeInTheDocument();
  });
  it('jumps to a question from the timeline', () => {
    let chosen;
    render(<QuestionTimeline questions={[{ number: 1, seconds: 40, outcome: 'correct' }, { number: 2, seconds: null, outcome: 'unanswered' }]} onSelect={question => { chosen = question.number; }} />);
    fireEvent.click(screen.getByRole('button', { name: /Question 2/ }));
    expect(chosen).toBe(2);
  });
  it('uses whole, evenly spaced axis steps that cover the data', () => {
    expect(axisTicks(0)).toEqual([0, 5, 10]);
    expect(axisTicks(3)).toEqual([0, 1, 2, 3]);
    expect(axisTicks(73).at(-1)).toBeGreaterThanOrEqual(73);
    expect(timeTicks(118)).toEqual([0, 30, 60, 90, 120]);
  });
});
