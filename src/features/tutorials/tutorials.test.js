import { existsSync, statSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import { getPublicMeta, movedTutorials } from '../../publicSite/metadata';
import { workflows } from '../../publicSite/studyContent';
import { CATEGORIES, TUTORIALS, after, before, search, toWatch, tutorial } from './catalog';
import transcripts from './transcripts.js';

beforeEach(() => { localStorage.clear(); vi.resetModules(); });

it('has a video, captions and a picture for every tutorial, and a transcript that fits it', () => {
  expect(TUTORIALS[0].id).toBe('getting-started');
  for (const item of TUTORIALS) {
    for (const kind of ['mp4', 'vtt', 'jpg']) expect(existsSync(`public/tutorials/${item.id}.${kind}`), `${item.id}.${kind}`).toBe(true);
    expect(statSync(`public/tutorials/${item.id}.mp4`).size).toBeLessThan(12e6);
    expect(item.seconds).toBeGreaterThan(20); expect(item.seconds).toBeLessThan(120); expect(item.page).toMatch(/^\//); expect(item.open).toBeTruthy();
    const times = transcripts[item.id].map(([at]) => at); expect(times).toEqual([...times].sort((a, b) => a - b)); expect(times.at(-1)).toBeLessThan(item.seconds);
    expect(transcripts[item.id].map(line => line[1]).join(' ')).not.toMatch(/S A T|I D\b/);
    expect(getPublicMeta(`/tutorials/${item.id}`).title).toContain(item.title);
  }
});
it('has one order, which Previous, Up next and the categories follow', () => {
  expect(TUTORIALS.slice(0, 7).map(item => item.title)).toEqual(['Getting started with Parset', 'Setting up your account', 'Understanding your dashboard', 'Importing your SAT score report', 'Generating your first study plan', 'Understanding daily recommendations', 'Adjusting your study schedule']);
  expect(CATEGORIES).toEqual(['Getting started', 'Study plans', 'Practice and quizzes', 'Your progress', 'Calendar', 'Studying with friends']);
  expect(CATEGORIES.flatMap(name => TUTORIALS.filter(item => item.category === name))).toEqual(TUTORIALS); // no category is split
  TUTORIALS.forEach((item, index) => { expect(after(item.id)).toBe(TUTORIALS[index + 1] ?? null); expect(before(item.id)).toBe(TUTORIALS[index - 1] ?? null); });
});
it('continues with what was left halfway, then with the first one not watched', () => {
  const ids = TUTORIALS.map(item => item.id), all = Object.fromEntries(ids.map(id => [id, -1]));
  expect(toWatch({}).id).toBe(ids[0]); expect(toWatch({ [ids[0]]: -1, [ids[1]]: -1 }).id).toBe(ids[2]); expect(toWatch({ [ids[0]]: -1, [ids[6]]: 12 }).id).toBe(ids[6]); expect(toWatch(all).id).toBe(ids[0]);
});
it('leads old addresses and links on other pages to videos that exist', () => {
  for (const id of [...Object.values(movedTutorials), ...workflows.map(row => row[3])]) expect(tutorial(id), id).toBeTruthy();
  expect(tutorial('constructor')).toBeNull();
});
it('searches titles, descriptions and what is said, within a category', () => {
  expect(search('')).toHaveLength(TUTORIALS.length); expect(search('zebra')).toHaveLength(0);
  expect(search('GOOGLE calendar').map(item => item.id)).toContain('google-calendar');
  expect(search('', CATEGORIES.at(-1)).every(item => item.category === CATEGORIES.at(-1))).toBe(true);
  expect(search('eraser').length).toBeLessThan(search('eraser', '', transcripts).length);
});
it('keeps the further of two places, and watched for good', async () => {
  const { DONE, merge } = await import('./progress');
  expect(merge({ a: 10, b: DONE, c: 5 }, { a: 20, b: 3, c: DONE, d: 7, e: 'x' })).toEqual({ a: 20, b: DONE, c: DONE, d: 7 });
});
it('saves to the account only when a video stops, and only when something changed', async () => {
  const { DONE, followAccount, keep, mark } = await import('./progress'), save = vi.fn();
  followAccount('u1', null, null); mark('calls', 12); keep(); expect(save).not.toHaveBeenCalled();
  followAccount('u1', { friends: DONE }, save); keep(); expect(save).toHaveBeenCalledWith({ calls: 12, friends: DONE });
  keep(); expect(save).toHaveBeenCalledTimes(1); mark('friends', 4); keep(); expect(save).toHaveBeenCalledTimes(1);
  followAccount('u2', null, save); expect(JSON.parse(localStorage.getItem('parset:tutorials:u2') ?? '{}')).toEqual({});
});
