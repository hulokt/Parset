export const localDay = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
export const calendarDate = key => new Date(`${key}T00:00:00`);
export function addCalendarDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function calendarRange(anchor, view) {
  const first = calendarDate(localDay(anchor));
  if (view === 'month') {
    first.setDate(1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const weeks = Math.ceil((first.getDay() + last.getDate()) / 7);
    return { start: addCalendarDays(first, -first.getDay()), days: weeks * 7 };
  }
  if (view === 'week') return { start: addCalendarDays(first, -first.getDay()), days: 7 };
  return { start: first, days: view === 'agenda' ? 14 : 1 };
}

export function overlapsEvent(event, day) {
  const start = calendarDate(day);
  const end = addCalendarDays(start, 1);
  return new Date(event.start) < end && new Date(event.end) > start;
}

export function timedLayout(events, day) {
  const date = calendarDate(day);
  const dayEnd = addCalendarDays(date, 1);
  const minute = value => {
    const time = new Date(value);
    if (time <= date) return 0;
    if (time >= dayEnd) return 1440;
    return time.getHours() * 60 + time.getMinutes();
  };
  const sorted = events.filter(event => !event.allDay && overlapsEvent(event, day)).map(event => ({
    event, from: minute(event.start), to: minute(event.end),
  })).sort((a, b) => a.from - b.from || b.to - a.to);
  const result = [];
  let cluster = [];
  let lanes = [];
  let until = 0;
  const complete = () => result.push(...cluster.map(item => ({ ...item, columns: lanes.length })));
  for (const item of sorted) {
    if (item.from >= until && cluster.length) { complete(); cluster = []; lanes = []; }
    const lane = lanes.findIndex(end => end <= item.from);
    item.column = lane < 0 ? lanes.length : lane;
    item.to = Math.min(1440, Math.max(item.from + 20, item.to));
    lanes[item.column] = item.to;
    cluster.push(item);
    until = Math.max(until, item.to);
  }
  complete();
  return result;
}

export function expandLocalEvent(event, visibleStart, visibleEnd) {
  const recurrence = /^RRULE:FREQ=WEEKLY;COUNT=(\d+)$/.exec(event.recurrence || '');
  const occurrences = recurrence ? Math.min(52, Number(recurrence[1])) : 1;
  const expanded = [];
  for (let i = 0; i < occurrences; i++) {
    const start = addCalendarDays(new Date(event.start), i * 7);
    const end = addCalendarDays(new Date(event.end), i * 7);
    if (start < visibleEnd && end > visibleStart) expanded.push({ ...event, key: event.key + ':' + i, start, end });
  }
  return expanded;
}
