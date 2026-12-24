// The video player for every tutorial. Captions are drawn here from the caption file, so they match the app and can be turned off.
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pause, Play } from '../../components/ui/publicIcons';
import { clock, file, spoken } from './catalog';
import { CaptionsIcon, FullIcon, LeaveFullIcon, MutedIcon, ReplayIcon, SoundIcon } from './playerIcons';
import { DONE, keep, mark, resumeAt, useWatched } from './progress';
import './tutorials.css';

const SPEEDS = [.75, 1, 1.25, 1.5, 2], remembered = name => { try { return localStorage.getItem(`parset:player:${name}`); } catch { return null; } }, remember = (name, value) => { try { localStorage.setItem(`parset:player:${name}`, String(value)); } catch { /* storage may be blocked */ } };

/** The stage stays when the video changes, so full screen survives moving to the next tutorial. Everything about one video starts afresh. */
export default function Player(props) {
  const stage = useRef(null);
  return <div ref={stage} className="player-stage"><Screen key={props.item.id} stage={stage} {...props} /></div>;
}

let hushed = false; // muted for this visit, whichever video is playing
function Screen({ item, stage, onTime, control, next, autoStart = false }) {
  const video = useRef(null), frame = useRef(null), track = useRef(null), hide = useRef(0), watched = useWatched(), from = resumeAt(watched, item);
  const [state, setState] = useState({ playing: false, begun: false, waiting: false, ended: false, failed: false }), [time, setTime] = useState(0), [loaded, setLoaded] = useState(0), [quiet, setQuiet] = useState(false);
  const [volume, setVolume] = useState(1), [muted, setMuted] = useState(hushed), [captions, setCaptions] = useState(true), [speed, setSpeed] = useState(1), [line, setLine] = useState(''), [full, setFull] = useState(() => typeof document !== 'undefined' && Boolean(document.fullscreenElement));
  const put = changes => setState(before => ({ ...before, ...changes })), total = item.seconds;

  // Choices are kept for the next video. Read after the first paint, because public pages are drawn before the browser is known.
  useEffect(() => { setCaptions(remembered('captions') !== 'off'); const pace = Number(remembered('speed')), level = Number(remembered('volume') ?? 1); if (SPEEDS.includes(pace)) setSpeed(pace); if (level >= 0 && level <= 1) setVolume(level); }, []);
  useEffect(() => { video.current.playbackRate = speed; }, [speed]);
  useEffect(() => { video.current.volume = volume; video.current.muted = muted; hushed = muted; }, [volume, muted]);
  useEffect(() => { const change = () => setFull(document.fullscreenElement === stage.current); document.addEventListener('fullscreenchange', change); return () => document.removeEventListener('fullscreenchange', change); }, []);
  useEffect(() => { const text = track.current?.track; if (!text) return undefined; text.mode = 'hidden'; const change = () => setLine([...(text.activeCues ?? [])].map(cue => cue.text).join('\n')); text.addEventListener('cuechange', change); return () => text.removeEventListener('cuechange', change); }, []);
  const save = useCallback(() => { const at = Math.floor(video.current?.currentTime ?? 0); if (at > 2) mark(item.id, at >= total - 5 ? DONE : at); keep(); }, [item.id, total]);
  useEffect(() => { const leave = () => { if (document.visibilityState === 'hidden') save(); }; document.addEventListener('visibilitychange', leave); return () => { document.removeEventListener('visibilitychange', leave); clearTimeout(hide.current); }; }, [save]);
  useEffect(() => { const node = video.current; return () => { node.pause(); const at = Math.floor(node.currentTime); if (at > 2) mark(item.id, at >= total - 5 ? DONE : at); keep(); }; }, [item.id, total]);

  const play = async () => {
    const node = video.current; put({ failed: false });
    if (!state.begun) { node.playbackRate = speed; const start = resumeAt(watched, item); if (start && !node.currentTime) node.currentTime = start; }
    try { await node.play(); } catch (error) { if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') put({ failed: true, waiting: false }); }
  };
  const toggle = () => { if (video.current.paused) void play(); else video.current.pause(); };
  const seek = (at, start) => { const node = video.current, to = Math.max(0, Math.min(total - .05, at)); node.currentTime = to; setTime(to); put({ ended: false, begun: true }); if (start) void node.play().catch(() => {}); };
  useImperativeHandle(control, () => ({ seek: at => seek(at, true) }));
  useEffect(() => { if (!autoStart) return; if (document.fullscreenElement) frame.current.focus({ preventScroll: true }); void play(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const wake = () => { setQuiet(false); clearTimeout(hide.current); hide.current = setTimeout(() => { if (!video.current?.paused && !frame.current?.querySelector('.player__bar:focus-within :focus-visible')) setQuiet(true); }, 2600); };
  const fullscreen = () => { const node = stage.current; if (document.fullscreenElement) void document.exitFullscreen(); else if (node.requestFullscreen) void node.requestFullscreen(); else { track.current.track.mode = captions ? 'showing' : 'hidden'; video.current.webkitEnterFullscreen?.(); } };
  const flipCaptions = () => { setCaptions(!captions); remember('captions', captions ? 'off' : 'on'); };
  const pace = value => { setSpeed(value); remember('speed', value); };
  const loud = value => { setVolume(value); setMuted(false); remember('volume', value); };
  const keys = event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const range = event.target.type === 'range', button = event.target.closest('button, select'), key = event.key.toLowerCase();
    const act = { k: toggle, ' ': button ? null : toggle, arrowleft: range ? null : () => seek(time - 5), arrowright: range ? null : () => seek(time + 5), j: () => seek(time - 10), l: () => seek(time + 10), m: () => setMuted(!muted), c: flipCaptions, f: fullscreen }[key];
    if (!act || event.target.tagName === 'SELECT') return;
    event.preventDefault(); event.stopPropagation(); wake(); act();
  };
  const idle = !state.begun, silent = muted || volume === 0;
  return <div ref={frame} className="player" data-playing={state.playing || undefined} data-quiet={(quiet && state.playing) || undefined} data-idle={idle || undefined} role="region" tabIndex={-1} aria-label={`Video: ${item.title}`} onKeyDown={keys} onPointerMove={wake} onPointerLeave={() => state.playing && setQuiet(true)}>
    <video ref={video} src={file(item, 'mp4')} poster={file(item, 'jpg')} preload="none" playsInline tabIndex={-1} onClick={() => { frame.current.focus({ preventScroll: true }); if (idle || matchMedia('(hover: hover)').matches || !quiet) toggle(); else wake(); }}
      onPlay={() => { put({ playing: true, begun: true, ended: false }); wake(); }} onPause={() => { put({ playing: false }); setQuiet(false); save(); }} onWaiting={() => put({ waiting: true })} onPlaying={() => put({ waiting: false })} onCanPlay={() => put({ waiting: false })}
      onTimeUpdate={event => { const at = event.currentTarget.currentTime; setTime(at); onTime?.(at); }} onProgress={event => { const { buffered } = event.currentTarget; if (buffered.length) setLoaded(buffered.end(buffered.length - 1)); }}
      onEnded={() => { put({ ended: true, playing: false }); mark(item.id, DONE); keep(); }} onError={() => { if (video.current.error) put({ failed: true, waiting: false }); }}>
      <track ref={track} kind="captions" srcLang="en" label="English" src={file(item, 'vtt')} />
    </video>
    {captions && line && !idle && <p className="player__caption" aria-hidden="true"><span>{line}</span></p>}
    {state.waiting && <span className="player__wait" role="status"><span className="ps-sr">Loading the video</span></span>}
    {state.failed ? <div className="player__cover player__cover--failed" role="alert"><p>The video did not load. Check your connection.</p><button type="button" onClick={() => { video.current.load(); void play(); }}>Try again</button></div>
      : (idle || state.ended) && <div className="player__cover"><button type="button" className="player__start" onClick={() => { frame.current.focus({ preventScroll: true }); if (state.ended) seek(0, true); else void play(); }} aria-label={state.ended ? 'Watch again' : from ? `Continue from ${spoken(from)}` : `Play ${item.title}, ${spoken(total)}`}>
        {state.ended ? <ReplayIcon aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />}</button>{state.ended && next && <Link className="player__next" to={next.to} state={next.state}><span><small>Up next</small>{next.title}</span><ArrowRight aria-hidden="true" /></Link>}{idle && <span className="player__hint" aria-hidden="true">{from ? `Continue from ${clock(from)}` : clock(total)}</span>}</div>}
    <div className="player__bar" inert={idle ? '' : undefined}>
      <div className="player__seek" style={{ '--at': `${100 * time / total}%`, '--loaded': `${Math.min(100, 100 * loaded / total)}%` }}>
        {item.chapters.slice(1).map(chapter => <i key={chapter.at} style={{ left: `${100 * chapter.at / total}%` }} aria-hidden="true" />)}
        <input type="range" min={0} max={total} step={.1} value={Math.min(time, total)} aria-label="Position" aria-valuetext={`${spoken(time) || '0 seconds'} of ${spoken(total)}`} onChange={event => seek(Number(event.target.value))} /></div>
      <button type="button" className="player__key" aria-label={state.playing ? 'Pause' : 'Play'} onClick={toggle}>{state.playing ? <Pause weight="fill" aria-hidden="true" /> : <Play weight="fill" aria-hidden="true" />}</button>
      <div className="player__sound"><button type="button" className="player__key" aria-label={silent ? 'Turn sound on' : 'Mute'} onClick={() => { if (volume === 0) loud(1); else setMuted(!muted); }}>{silent ? <MutedIcon aria-hidden="true" /> : <SoundIcon aria-hidden="true" />}</button>
        <input type="range" min={0} max={1} step={.05} value={muted ? 0 : volume} aria-label="Volume" style={{ '--at': `${100 * (muted ? 0 : volume)}%` }} onChange={event => loud(Number(event.target.value))} /></div>
      <span className="player__time"><span>{clock(time)}</span> / {clock(total)}</span>
      <span className="player__space" />
      <label className="player__speed"><span className="ps-sr">Speed</span><select value={speed} onChange={event => pace(Number(event.target.value))}>{SPEEDS.map(value => <option key={value} value={value}>{value}x</option>)}</select></label>
      <button type="button" className="player__key" aria-label="Captions" aria-pressed={captions} onClick={flipCaptions}><CaptionsIcon weight={captions ? 'fill' : 'regular'} aria-hidden="true" /></button>
      <button type="button" className="player__key" aria-label={full ? 'Leave full screen' : 'Full screen'} onClick={fullscreen}>{full ? <LeaveFullIcon aria-hidden="true" /> : <FullIcon aria-hidden="true" />}</button>
    </div>
  </div>;
}
