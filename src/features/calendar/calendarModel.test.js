import { describe, expect, it } from 'vitest';
import { calendarDate, calendarRange, expandLocalEvent, localDay, overlapsEvent, timedLayout } from './calendarModel';

describe('study calendar dates and layout', () => {
  it('treats an all-day end as exclusive and repeats by wall-clock day', () => {
    const start = calendarDate('2026-12-16');
    const end = calendarDate('2026-12-17');
    const event = { key: 'day', start, end, allDay: true, recurrence: 'RRULE:FREQ=WEEKLY;COUNT=4' };
    expect(overlapsEvent(event, '2026-12-17')).toBe(false);
    expect(expandLocalEvent(event, start, calendarDate('2027-01-01')).map(item => localDay(item.start)))
      .toEqual(['2026-12-16','2026-12-23','2026-12-30']);
    expect(calendarRange(calendarDate('2026-12-19'), 'month').days).toBe(35);
    expect(calendarRange(calendarDate('2026-08-03'), 'month').days).toBe(42);
    expect(calendarRange(calendarDate('2026-02-22'), 'month').days).toBe(28);
    expect(localDay(calendarRange(start, 'week').start)).toBe('2026-12-13');
  });

  it('gives overlapping meetings distinct lanes and restores full width after a gap', () => {
    const event = (key, start, end) => ({ key, start: new Date('2026-12-16T' + start), end: new Date('2026-12-16T' + end) });
    const layout = timedLayout([event('one','09:00','10:00'),event('two','09:30','10:15'),event('three','12:00','13:00')], '2026-12-16');
    expect(layout.map(item => [item.column,item.columns])).toEqual([[0,2],[1,2],[0,1]]);
  });
});
