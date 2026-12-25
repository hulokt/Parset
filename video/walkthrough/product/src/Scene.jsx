import '@fontsource-variable/geist';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Logo } from '../../../src/Logo';
import { cameraAt, frameAt, pointerAt } from '../../../src/time';

const FONT = '"Geist Variable", sans-serif', INK = '#0e1116', clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }, ease = Easing.bezier(.16, 1, .3, 1);

/** The recorded screen filling the frame, with the camera and the pointer. No entrance and no click effects. */
function Screen({ data }) {
  const frame = useCurrentFrame(), { fps, width, height } = useVideoConfig(), seconds = frame / fps, { view } = data;
  const camera = cameraAt(data.camera, seconds, view), zoom = width / view.width * camera.scale, w = view.width * zoom, h = view.height * zoom;
  const place = (size, frameSize, at) => Math.min(0, Math.max(frameSize - size, frameSize / 2 - at * zoom));
  const pointer = pointerAt(data.moves, seconds, data.mouse), click = data.clicks.findLast(item => item.at <= seconds + .02 && seconds - item.at < .3), size = 30 * (1 + (camera.scale - 1) * .45);
  const press = click ? interpolate(seconds - click.at, [0, .09, .28], [1, .84, 1], clamp) : 1;
  return <div style={{ position: 'absolute', left: place(w, width, camera.x), top: place(h, height, camera.y), width: w, height: h }}>
    <Img src={staticFile(`frames/${frameAt(data.frames, seconds).name}`)} style={{ display: 'block', width: '100%', height: '100%' }} />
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
  const until = beat.at + (beat.words.find(word => word.word.startsWith('For'))?.from ?? beat.seconds * .6);
  return <div style={{ position: 'absolute', left: 34, top: 300, width: 540, opacity: fade(seconds, beat.at + .2, until), borderRadius: 16, overflow: 'hidden', background: '#fff', boxShadow: '0 0 0 1px #0e111626, 0 40px 90px -30px #0e111680' }}>
    <div style={{ padding: '14px 24px', borderBottom: '1px solid #0e11161f', font: `600 22px ${FONT}`, color: INK }}>Sample score report · made-up student</div>
    <Img src={staticFile('report.png')} style={{ display: 'block', width: '100%' }} /></div>;
}

/** The last seconds: the name and the address. */
function End({ data, seconds }) {
  const last = data.beats.at(-1), from = last.at + last.seconds + .25, shown = interpolate(seconds, [from, from + .6], [0, 1], { ...clamp, easing: ease });
  return <AbsoluteFill style={{ background: '#fff', opacity: shown, justifyContent: 'center', alignItems: 'center', gap: 44, font: `500 52px ${FONT}`, color: INK }}><Logo height={110} /><div>parset.org</div></AbsoluteFill>;
}

export function Scene({ data }) {
  const seconds = useCurrentFrame() / useVideoConfig().fps;
  return <AbsoluteFill style={{ background: '#fff' }}><Screen data={data} />
    {data.beats.map(beat => beat.note && <Note key={beat.id} beat={beat} seconds={seconds} />)}
    {data.beats.map(beat => beat.pdf && <Report key={beat.id} beat={beat} seconds={seconds} />)}
    {data.id === 'close' && <End data={data} seconds={seconds} />}
  </AbsoluteFill>;
}
