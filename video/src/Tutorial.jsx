import '@fontsource-variable/geist';
import { Audio } from '@remotion/media';
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Logo } from './Logo';
import { cameraAt, frameAt, glide, LEAD, pointerAt } from './time';

const FONT = '"Geist Variable", sans-serif', INK = '#0e1116', PAPER = '#e9edf8', INSET = 1764, clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

/** The recorded screen, with the camera and the pointer. */
function Screen({ data }) {
  const frame = useCurrentFrame(), { fps, width, height } = useVideoConfig(), seconds = frame / fps, { view } = data;
  const camera = cameraAt(data.camera, seconds, view), full = INSET / view.width, zoom = full * camera.scale, w = view.width * zoom, h = view.height * zoom;
  // Zoomed in, the picture fills the frame and never shows past its own edge. Zoomed out, it sits in the middle.
  const place = (size, frameSize, at) => size <= frameSize ? (frameSize - size) / 2 : Math.min(0, Math.max(frameSize - size, frameSize / 2 - at * zoom)), close = interpolate(camera.scale, [1, 1.12], [0, 1], clamp);
  const x = place(w, width, camera.x) * close + (width - w) / 2 * (1 - close), y = place(h, height, camera.y) * close + (height - h) / 2 * (1 - close);
  const rise = interpolate(frame, [(LEAD - .75) * fps, (LEAD + .1) * fps], [1, 0], { ...clamp, easing: Easing.bezier(.16, 1, .3, 1) }), leave = interpolate(frame, [(data.seconds - .5) * fps, data.seconds * fps - 1], [0, 1], clamp);
  const pointer = pointerAt(data.moves, seconds, data.mouse), click = data.clicks.findLast(item => item.at <= seconds + .02 && seconds - item.at < .6), since = click ? seconds - click.at : 1, size = 30 * (1 + (camera.scale - 1) * .45);
  const press = interpolate(since, [0, .09, .28], [1, .82, 1], clamp);
  return <AbsoluteFill style={{ opacity: 1 - leave }}>
    <div style={{ position: 'absolute', left: x, top: y + rise * height, width: w, height: h, borderRadius: 20 * (1 - close), overflow: 'hidden', background: '#fff', boxShadow: '0 0 0 1px #0e11161a, 0 40px 90px -40px #0e111659' }}>
      <Img src={staticFile(`frames/${frameAt(data.frames, seconds).name}`)} style={{ display: 'block', width: '100%', height: '100%' }} />
      {click && <div style={{ position: 'absolute', left: click.x * zoom, top: click.y * zoom, width: 76, height: 76, margin: -38, borderRadius: '50%', border: '3px solid #2f5bea', scale: String(interpolate(since, [0, .5], [.25, 1], { ...clamp, easing: Easing.out(Easing.cubic) })), opacity: interpolate(since, [0, .08, .5], [0, .9, 0], clamp) }} />}
      <svg viewBox="0 0 24 28" width={size} height={size * 28 / 24} style={{ position: 'absolute', left: pointer.x * zoom - size * .1, top: pointer.y * zoom - size * .06, scale: String(press), transformOrigin: '10% 6%', overflow: 'visible', filter: 'drop-shadow(0 3px 5px #0007)', opacity: interpolate(frame, [(LEAD - .1) * fps, (LEAD + .3) * fps], [0, 1], clamp) }}><path d="M2.4 1.6v20.6l5.3-4.7 3.4 7.9 4-1.7-3.4-7.8h7.1z" fill="#0e1116" stroke="#fff" strokeWidth="1.9" strokeLinejoin="round" /></svg>
    </div></AbsoluteFill>;
}

function Title({ data }) {
  const frame = useCurrentFrame(), { fps } = useVideoConfig(), out = interpolate(frame, [(LEAD - .7) * fps, (LEAD - .15) * fps], [0, 1], { ...clamp, easing: glide }), come = from => interpolate(frame, [from * fps, (from + .55) * fps], [0, 1], { ...clamp, easing: Easing.bezier(.16, 1, .3, 1) });
  return <AbsoluteFill style={{ justifyContent: 'center', padding: '0 170px', fontFamily: FONT, color: INK, opacity: 1 - out, translate: `0px ${-90 * out}px` }}>
    <div style={{ opacity: come(0), marginBottom: 46 }}><Logo height={46} /></div>
    <h1 style={{ margin: 0, maxWidth: 1400, fontSize: 104, lineHeight: 1.06, fontWeight: 600, letterSpacing: '-.045em', textWrap: 'balance', opacity: come(.08), translate: `0px ${28 * (1 - come(.08))}px` }}>{data.title}</h1></AbsoluteFill>;
}

/** Only for copies shared outside Parset. The player in the app draws its own captions, which can be turned off. */
function Captions({ data }) {
  const seconds = useCurrentFrame() / useVideoConfig().fps, cue = data.cues.find(item => seconds >= item.from - .05 && seconds < item.to);
  return cue ? <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 58 }}><p style={{ margin: 0, maxWidth: 1300, padding: '14px 26px', borderRadius: 16, background: '#0e1116e6', color: '#fff', font: `500 38px/1.35 ${FONT}`, textAlign: 'center', textWrap: 'balance' }}>{cue.text}</p></AbsoluteFill> : null;
}

export function Tutorial({ data, captions }) {
  return <AbsoluteFill style={{ background: PAPER }}><Title data={data} /><Screen data={data} />{captions && <Captions data={data} />}<Audio src={staticFile('voice.wav')} /></AbsoluteFill>;
}
