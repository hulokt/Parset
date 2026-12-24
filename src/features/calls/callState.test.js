import { describe, expect, it } from 'vitest';
import { clock, phaseOf, phaseText, PHASES, placeMini } from './callState';

const call = { id: 'c', since: null, ringing: null }, on = { on: true, muted: false, links: {} };
const phase = more => phaseOf({ call, voice: on, status: 'on', others: [], incoming: null, notice: null, ...more });

describe('phaseOf', () => {
  it('tells an incoming call from no call, and forgets a missed one', () => {
    expect(phase({ call: null })).toBe('idle');
    expect(phase({ call: null, incoming: { id: 'c' } })).toBe('incoming');
    expect(phase({ call: null, incoming: { id: 'c', missed: true } })).toBe('idle');
    expect(phase({ call: null, notice: { text: 'Call ended.' } })).toBe('ended');
  });
  it('waits for the microphone before anything else', () => expect(phase({ voice: { ...on, on: false }, call: { ...call, ringing: 'soon' } })).toBe('microphone'));
  it('is outgoing only while it really rings', () => {
    expect(phase({ call: { ...call, ringing: 'soon' } })).toBe('connecting');
    expect(phase({ call: { ...call, ringing: 'on' } })).toBe('outgoing');
    expect(phase({ call: { ...call, ringing: 'on' }, others: ['b'] })).toBe('connecting');
  });
  it('connects, reconnects and fails by the links, not by the channel', () => {
    const live = { ...call, since: 1, heard: true };
    expect(phase({ call: { ...call, since: 1 }, others: ['b'], voice: { ...on, links: { b: 'connecting' } } })).toBe('connecting');
    expect(phase({ call: live, others: ['b'], voice: { ...on, links: { b: 'on' } } })).toBe('connected');
    expect(phase({ call: live, others: ['b'], status: 'connecting', voice: { ...on, links: { b: 'on' } } })).toBe('connected');
    expect(phase({ call: live, others: ['b'], voice: { ...on, links: { b: 'connecting' } } })).toBe('reconnecting');
    expect(phase({ call: live, others: [], status: 'connecting' })).toBe('reconnecting');
    expect(phase({ call: live, others: ['b'], voice: { ...on, links: { b: 'failed' } } })).toBe('failed');
  });
  it('being muted never changes the phase', () => expect(phase({ call: { ...call, since: 1 }, others: ['b'], voice: { on: true, muted: true, links: { b: 'on' } } })).toBe('connected'));
  it('only a running or finished call has no line of its own', () => expect(PHASES.filter(name => !phaseText(name))).toEqual(['idle', 'connected', 'ended']));
});

describe('placeMini', () => {
  const view = { width: 1000, height: 700 }, size = { width: 260, height: 60, view };
  it('sits in the bottom right corner of an empty page', () => expect(placeMini({ ...size, taken: [] })).toMatchObject({ left: 724, top: 624, clear: true }));
  it('moves off a footer and off the answers', () => {
    const footer = { left: 0, right: 1000, top: 620, bottom: 700 }, answers = { left: 500, right: 1000, top: 200, bottom: 600 };
    const spot = placeMini({ ...size, taken: [footer, answers] });
    expect(spot.clear).toBe(true);
    expect(spot.left + 260 <= 500 || spot.top + 60 <= 200).toBe(true);
  });
  it('says so when there is no free place', () => expect(placeMini({ ...size, taken: [{ left: 0, top: 0, right: 1000, bottom: 700 }] }).clear).toBe(false));
});

it('clock', () => { expect(clock(65_000)).toBe('1:05'); expect(clock(3_725_000)).toBe('1:02:05'); expect(clock(-5)).toBe('0:00'); });
