import '@fontsource-variable/geist';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Logo } from './Logo';
import { cameraAt, frameAt, pointerAt } from '../../../src/time';

const DARK = '#0b0d12', FONT = '"Geist Variable", sans-serif', INK = '#0e1116', clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }, ease = Easing.bezier(.16, 1, .3, 1);

const DISSOLVE = .2;
/** The picture just before a cut fades out over the new one, so that skipped waiting never reads as a jump. */
function Before({ data }) {
  const seconds = useCurrentFrame() / useVideoConfig().fps, cut = data.cuts.findLast(at => at <= seconds && seconds - at < DISSOLVE && at > .1);
  if (cut == null) return null;
  return <Img src={staticFile(`frames/${frameAt(data.frames, cut - .02).name}`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: interpolate(seconds - cut, [0, DISSOLVE], [1, 0], clamp) }} />;
}

/** The recorded screen filling the frame, with the camera and the pointer. No entrance and no click effects. */
function Screen({ data }) {
  const frame = useCurrentFrame(), { fps, width, height } = useVideoConfig(), seconds = frame / fps, { view } = data;
  const camera = cameraAt(data.camera, seconds, view), zoom = width / view.width * camera.scale, w = view.width * zoom, h = view.height * zoom;
  const place = (size, frameSize, at) => Math.min(0, Math.max(frameSize - size, frameSize / 2 - at * zoom));
  const pointer = pointerAt(data.moves, seconds, data.mouse), click = data.clicks.findLast(item => item.at <= seconds + .02 && seconds - item.at < .3), size = 30 * (1 + (camera.scale - 1) * .45);
  const press = click ? interpolate(seconds - click.at, [0, .09, .28], [1, .84, 1], clamp) : 1;
  return <div style={{ position: 'absolute', left: place(w, width, camera.x), top: place(h, height, camera.y), width: w, height: h }}>
    <Img src={staticFile(`frames/${frameAt(data.frames, seconds).name}`)} style={{ display: 'block', width: '100%', height: '100%' }} />
    <Before data={data} />
    <svg viewBox="0 0 24 28" width={size} height={size * 28 / 24} style={{ position: 'absolute', left: pointer.x * zoom - size * .1, top: pointer.y * zoom - size * .06, scale: String(press), transformOrigin: '10% 6%', overflow: 'visible', filter: 'drop-shadow(0 3px 5px #0007)' }}><path d="M2.4 1.6v20.6l5.3-4.7 3.4 7.9 4-1.7-3.4-7.8h7.1z" fill={INK} stroke="#fff" strokeWidth="1.9" strokeLinejoin="round" /></svg>
  </div>;
}

const fade = (seconds, from, to) => Math.min(interpolate(seconds, [from, from + .3], [0, 1], { ...clamp, easing: ease }), interpolate(seconds, [to - .25, to], [1, 0], clamp));

/** A short technical annotation for the length of its paragraph. */
function Note({ beat, seconds }) {
  return <div style={{ position: 'absolute', left: 0, right: 0, bottom: 34, display: 'flex', justifyContent: 'center', opacity: fade(seconds, beat.at + .4, Math.max(beat.end, beat.at + 3)) }}>
    <div style={{ padding: '13px 26px', borderRadius: 14, background: '#0e1116ee', color: '#fff', font: `500 29px/1.3 ${FONT}`, whiteSpace: 'nowrap' }}>{beat.note}</div></div>;
}

/** The score report the app is reading, shown beside it until the narration moves on to what was read. */
function Report({ beat, seconds }) {
  const until = beat.at + (beat.words.find(word => word.word.startsWith('breakdown'))?.from ?? beat.seconds * .6);
  return <div style={{ position: 'absolute', left: 34, top: 300, width: 540, opacity: fade(seconds, beat.at + .2, until), borderRadius: 16, overflow: 'hidden', background: '#fff', boxShadow: '0 0 0 1px #0e111626, 0 40px 90px -30px #0e111680' }}>
    <div style={{ padding: '14px 24px', borderBottom: '1px solid #0e11161f', font: `600 22px ${FONT}`, color: INK }}>Sample report · made-up student</div>
    <Img src={staticFile('report.png')} style={{ display: 'block', width: '100%' }} /></div>;
}

/** The last seconds: the name and the address. */
function End({ data, seconds }) {
  const last = data.beats.at(-1), from = last.at + last.seconds + .25, shown = interpolate(seconds, [from, from + .6], [0, 1], { ...clamp, easing: ease });
  return <AbsoluteFill style={{ background: DARK, opacity: shown, justifyContent: 'center', alignItems: 'center', gap: 44, font: `500 52px ${FONT}`, color: '#fff' }}><Logo height={120} /><div>parset.org</div></AbsoluteFill>;
}

export function Scene({ data }) {
  const seconds = useCurrentFrame() / useVideoConfig().fps, enter = interpolate(seconds, [0, .22], [0, 1], clamp);
  return <AbsoluteFill style={{ background: DARK }}><AbsoluteFill style={{ opacity: enter }}><Screen data={data} /></AbsoluteFill>
    {data.beats.map(beat => beat.note && <Note key={beat.id} beat={beat} seconds={seconds} />)}
    {data.beats.map(beat => beat.pdf && <Report key={beat.id} beat={beat} seconds={seconds} />)}
    {data.id === 'close' && <End data={data} seconds={seconds} />}
  </AbsoluteFill>;
}
