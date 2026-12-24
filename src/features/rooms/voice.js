// Voice and screen sharing for up to six people. Sound and pictures go straight between browsers, so there is no call service to pay for.
// The room's private channel only carries the handshakes. The microphone opens when someone joins, never before.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
export const canTalk = () => typeof RTCPeerConnection !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
/** Phones and tablets can watch a shared screen, but their browsers cannot share one. */
export const canShare = () => Boolean(navigator.mediaDevices?.getDisplayMedia) && window.matchMedia('(any-hover: hover) and (any-pointer: fine)').matches;
const REFUSED = { NotAllowedError: 'Your browser is blocking the microphone. Allow it in the address bar, then try again.', NotFoundError: 'No microphone was found on this device.', NotReadableError: 'Another app is using your microphone.' };
const RETRIES = 3, GIVE_UP_MS = 14_000, SOUND = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
/** Browsers that let a page choose the speaker. The others follow the system setting, so the choice is not offered there. */
export const canPickSpeaker = () => typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
const saved = kind => { try { return localStorage.getItem(`parset:call:${kind}`) ?? ''; } catch { return ''; } };
const save = (kind, id) => { try { localStorage.setItem(`parset:call:${kind}`, id); } catch { /* storage may be blocked */ } };
/** Opens the microphone chosen last time, or the usual one when that is gone. */
async function openMic(id) {
  try { return await navigator.mediaDevices.getUserMedia({ audio: { ...SOUND, ...(id ? { deviceId: { exact: id } } : {}) } }); }
  catch (error) { if (!id || !['OverconstrainedError', 'NotFoundError'].includes(error.name)) throw error; return navigator.mediaDevices.getUserMedia({ audio: SOUND }); }
}

function level(context, stream) {
  const meter = context.createAnalyser(); meter.fftSize = 256;
  const source = context.createMediaStreamSource(stream); source.connect(meter);
  const data = new Uint8Array(meter.fftSize);
  return { loud: () => { meter.getByteTimeDomainData(data); return Math.sqrt(data.reduce((sum, value) => sum + (value - 128) ** 2, 0) / data.length) > 4; }, stop: () => source.disconnect() };
}

export function useVoice({ live, me, ids }) {
  const [state, setState] = useState({ on: false, busy: false, muted: false, sharing: false, error: '' }), [links, setLinks] = useState({}), [screens, setScreens] = useState({}), [speaking, setSpeaking] = useState([]), [hushed, setHushed] = useState([]), [devices, setDevices] = useState({ mics: [], speakers: [], mic: '', speaker: '' });
  const session = useRef(null), quiet = useRef(new Set()), latest = useRef(live), allowed = useRef(ids), { status, peers, signals } = live;
  latest.current = live; allowed.current = ids;

  const tell = useCallback(() => {
    const call = session.current;
    if (call) latest.current.share({ voice: { id: call.id, muted: !call.stream.getAudioTracks()[0].enabled, screen: Boolean(call.screen) } });
  }, []);

  const drop = useCallback(id => {
    const link = session.current?.links.get(id);
    if (!link) return;
    session.current.links.delete(id); clearTimeout(link.grace); clearTimeout(link.giveUp);
    link.connection.onconnectionstatechange = null; link.connection.close(); link.meter?.stop(); link.sound.srcObject = null;
    for (const change of [setLinks, setScreens]) change(old => { const next = { ...old }; delete next[id]; return next; });
  }, []);

  const offer = useCallback((id, made, again) => {
    const call = session.current, { connection } = made;
    return connection.createOffer(again ? { iceRestart: true } : undefined).then(next => connection.setLocalDescription(next))
      .then(() => latest.current.signal(id, { from: call.id, for: made.theirs, sdp: connection.localDescription.toJSON() })).catch(() => {});
  }, []);

  /** One connection per pair and per call. The person whose id sorts first makes the offer, so offers never cross. */
  const link = useCallback((id, theirs) => {
    const call = session.current, known = call.links.get(id);
    if (known?.theirs === theirs) return known;
    drop(id);
    const connection = new RTCPeerConnection(ICE), sound = new Audio(), made = { theirs, connection, sound, waiting: [], work: Promise.resolve(), meter: null, video: null, grace: 0, giveUp: 0, tries: 0 };
    sound.autoplay = true; sound.muted = quiet.current.has(id);
    if (canPickSpeaker() && saved('speaker')) void sound.setSinkId(saved('speaker')).catch(() => {});
    call.links.set(id, made); setLinks(old => ({ ...old, [id]: 'connecting' }));
    call.stream.getTracks().forEach(track => connection.addTrack(track, call.stream));
    connection.ontrack = ({ track }) => {
      const stream = new MediaStream([track]);
      if (track.kind === 'video') { setScreens(old => ({ ...old, [id]: stream })); return; }
      sound.srcObject = stream; void sound.play().catch(() => {}); made.meter?.stop(); made.meter = level(call.context, stream);
    };
    connection.onicecandidate = ({ candidate }) => { if (candidate) latest.current.signal(id, { from: call.id, for: theirs, ice: candidate.toJSON() }); };
    connection.onconnectionstatechange = () => {
      if (call.links.get(id) !== made) return;
      const now = connection.connectionState;
      setLinks(old => ({ ...old, [id]: now === 'connected' ? 'on' : 'connecting' }));
      if (now === 'connected') { clearTimeout(made.giveUp); made.giveUp = 0; made.tries = 0; return; }
      if (now !== 'failed') return;
      // Networks change, on a phone above all. Look for a new way through before saying it did not work.
      made.giveUp ||= setTimeout(() => { if (call.links.get(id) === made && connection.connectionState !== 'connected') setLinks(old => ({ ...old, [id]: 'failed' })); }, GIVE_UP_MS);
      if (me < id && made.tries++ < RETRIES) setTimeout(() => { if (call.links.get(id) === made && connection.connectionState === 'failed') void offer(id, made, true); }, 700 * made.tries);
    };
    return made;
  }, [drop, me, offer]);

  const wanted = useRef(false);
  const leave = useCallback(() => {
    wanted.current = false;
    const call = session.current;
    if (!call) { setState(old => old.busy ? { ...old, busy: false } : old); return; }
    for (const [id, made] of [...call.links]) { latest.current.signal(id, { from: call.id, for: made.theirs, bye: true }); drop(id); }
    call.screen?.stop();
    call.stream.getTracks().forEach(track => track.stop()); clearInterval(call.timer); void call.context.close().catch(() => {});
    session.current = null; latest.current.share({ voice: null });
    setState(old => ({ ...old, on: false, busy: false, muted: false, sharing: false })); setSpeaking([]); setLinks({}); quiet.current.clear(); setHushed([]);
  }, [drop]);

  const listDevices = useCallback(async () => {
    const all = await navigator.mediaDevices.enumerateDevices().catch(() => []), of = kind => all.filter(item => item.kind === kind && item.deviceId).map((item, index) => ({ id: item.deviceId, name: item.label || `${kind === 'audioinput' ? 'Microphone' : 'Speaker'} ${index + 1}` }));
    const track = session.current?.stream.getAudioTracks()[0], mics = of('audioinput'), speakers = canPickSpeaker() ? of('audiooutput') : [];
    setDevices({ mics, speakers, mic: track?.getSettings().deviceId ?? '', speaker: speakers.some(item => item.id === saved('speaker')) ? saved('speaker') : speakers[0]?.id ?? '' });
  }, []);
  /** Moves the call to another microphone without dropping anyone. */
  const pickMic = useCallback(async id => {
    const call = session.current;
    if (!call) return;
    try {
      const stream = await openMic(id), [track] = stream.getAudioTracks(), [old] = call.stream.getAudioTracks();
      if (session.current !== call) { track.stop(); return; }
      track.enabled = old.enabled; save('mic', id); old.onended = null; old.stop(); call.stream = stream; call.own.stop(); call.own = level(call.context, stream); track.onended = call.lost;
      await Promise.all([...call.links.values()].map(made => made.connection.getSenders().find(sender => sender.track?.kind === 'audio')?.replaceTrack(track)));
      setState(past => ({ ...past, error: '' }));
    } catch (error) { setState(old => ({ ...old, error: REFUSED[error.name] ?? 'That microphone could not start.' })); }
    void listDevices();
  }, [listDevices]);
  const pickSpeaker = useCallback(async id => {
    save('speaker', id);
    await Promise.all([...(session.current?.links.values() ?? [])].map(made => made.sound.setSinkId(id).catch(() => {}))); void listDevices();
  }, [listDevices]);
  /** Silences one person on this side only. They are not told, and nobody else is affected. */
  const hush = useCallback(id => {
    if (!quiet.current.delete(id)) quiet.current.add(id);
    const made = session.current?.links.get(id); if (made) made.sound.muted = quiet.current.has(id);
    setHushed([...quiet.current]);
  }, []);

  /** Opens the microphone. Gives back why it could not, or null. */
  const join = useCallback(async () => {
    if (session.current) return null;
    const attempt = {}; wanted.current = attempt; setState({ on: false, busy: true, muted: false, sharing: false, error: '' });
    try {
      const stream = await openMic(saved('mic'));
      if (wanted.current !== attempt) { stream.getTracks().forEach(track => track.stop()); return null; }
      const context = new AudioContext(), call = { id: crypto.randomUUID(), stream, context, own: level(context, stream), links: new Map(), screen: null };
      call.lost = () => { if (session.current === call) { setState(old => ({ ...old, error: 'Your microphone was disconnected.' })); void pickMic(''); } };
      stream.getAudioTracks()[0].onended = call.lost;
      call.timer = setInterval(() => {
        const loud = [...(call.stream.getAudioTracks()[0].enabled && call.own.loud() ? [me] : []), ...[...call.links].filter(([, item]) => item.meter?.loud()).map(([id]) => id)];
        setSpeaking(old => old.join() === loud.join() ? old : loud);
      }, 160);
      session.current = call; wanted.current = false; tell(); void listDevices();
      setState({ on: true, busy: false, muted: false, sharing: false, error: '' });
      return null;
    } catch (error) {
      if (wanted.current !== attempt) return null;
      const why = REFUSED[error.name] ?? 'Voice could not start on this device.';
      wanted.current = false; setState({ on: false, busy: false, muted: false, sharing: false, error: why });
      return why;
    }
  }, [me, tell, listDevices, pickMic]);
  useEffect(() => { const media = navigator.mediaDevices; if (!state.on || !media?.addEventListener) return undefined; media.addEventListener('devicechange', listDevices); return () => media.removeEventListener('devicechange', listDevices); }, [state.on, listDevices]);

  const mute = useCallback(() => {
    const call = session.current;
    if (!call) return;
    const track = call.stream.getAudioTracks()[0]; track.enabled = !track.enabled;
    tell(); setState(old => ({ ...old, muted: !track.enabled }));
  }, [tell]);

  // Every connection has a place for a picture from the start, so a screen can appear without a second handshake.
  const show = useCallback(async made => {
    const { video } = made, track = session.current?.screen ?? null;
    if (!video) return;
    await video.sender.replaceTrack(track);
    if (!track) return;
    const settings = video.sender.getParameters();
    if (settings.encodings?.length) { settings.encodings[0].maxBitrate = 2_500_000; settings.degradationPreference = 'maintain-resolution'; await video.sender.setParameters(settings).catch(() => {}); }
  }, []);
  const stopSharing = useCallback(() => {
    const call = session.current;
    if (!call?.screen) return;
    call.screen.onended = null; call.screen.stop(); call.screen = null;
    for (const made of call.links.values()) void show(made).catch(() => {});
    tell(); setState(old => ({ ...old, sharing: false }));
  }, [show, tell]);
  const shareScreen = useCallback(async () => {
    const call = session.current;
    if (!call || call.screen) return;
    setState(old => ({ ...old, error: '' }));
    let picture;
    try { picture = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 10, max: 15 } }, audio: false }); }
    catch (error) { if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') setState(old => ({ ...old, error: 'This browser could not share your screen.' })); return; }
    const [track] = picture.getVideoTracks();
    if (session.current !== call || call.screen || !track) { picture.getTracks().forEach(item => item.stop()); return; }
    track.contentHint = 'detail'; track.onended = stopSharing; call.screen = track; // text stays sharp, even if movement is less smooth
    for (const made of call.links.values()) void show(made).catch(() => {});
    tell(); setState(old => ({ ...old, sharing: true }));
  }, [show, stopSharing, tell]);

  // Connect to whoever is in the call, and let go of whoever left it.
  const inCall = ids.filter(id => id !== me && peers[id]?.voice).map(id => `${id}=${peers[id].voice.id}`).sort().join(' ');
  useEffect(() => {
    const call = session.current;
    if (!state.on || !call) return;
    const others = new Map(inCall ? inCall.split(' ').map(item => item.split('=')) : []);
    for (const [id, made] of [...call.links]) {
      if (others.has(id)) { clearTimeout(made.grace); made.grace = 0; continue; }
      // The sound does not need the channel. When only the channel blinked, keep talking and give them time to come back.
      const blinked = allowed.current.includes(id) && !latest.current.peers[id] && made.connection.connectionState === 'connected';
      if (!blinked) drop(id); else made.grace ||= setTimeout(() => { if (call.links.get(id) === made && !latest.current.peers[id]?.voice) drop(id); }, 8000);
    }
    for (const [id, theirs] of others) {
      if (me > id || call.links.get(id)?.theirs === theirs) continue;
      const made = link(id, theirs), { connection } = made;
      made.video = connection.addTransceiver('video', { direction: 'sendrecv' });
      show(made).then(() => offer(id, made)).catch(() => {});
    }
  }, [state.on, inCall, me, drop, link, show, offer]);

  useEffect(() => {
    signals.current = (id, message) => {
      const call = session.current;
      if (!call || message?.for !== call.id || typeof message.from !== 'string') return;
      if (message.bye) { if (call.links.get(id)?.theirs === message.from) drop(id); return; }
      const made = link(id, message.from), { connection } = made;
      made.work = made.work.then(async () => {
        if (message.sdp) {
          await connection.setRemoteDescription(message.sdp);
          for (const ice of made.waiting.splice(0)) await connection.addIceCandidate(ice);
          if (message.sdp.type === 'offer') {
            made.video = connection.getTransceivers().find(item => item.receiver.track.kind === 'video') ?? null;
            if (made.video) { made.video.direction = 'sendrecv'; await show(made); }
            await connection.setLocalDescription(await connection.createAnswer()); latest.current.signal(id, { from: call.id, for: message.from, sdp: connection.localDescription.toJSON() });
          }
        } else if (message.ice) { if (connection.remoteDescription) await connection.addIceCandidate(message.ice); else made.waiting.push(message.ice); }
      }).catch(() => {});
    };
    return () => { signals.current = null; };
  }, [signals, link, show, drop]);

  // The room's channel closes when a race starts, and the call goes with it.
  useEffect(() => { if (status === 'off' && session.current) leave(); }, [status, leave]);
  useEffect(() => leave, [leave]);
  useEffect(() => { if (state.on && status === 'on') tell(); }, [state.on, status, tell]);
  /** Whose screen to show: one at a time, whoever is sharing. */
  const sharer = state.on ? ids.find(id => id !== me && peers[id]?.voice?.screen && screens[id]) : undefined;
  const stream = sharer ? screens[sharer] : null;
  return useMemo(() => ({ ...state, links, speaking, hushed, devices, screen: sharer ? { id: sharer, stream } : null, join, leave, mute, hush, pickMic, pickSpeaker, shareScreen, stopSharing }), [state, links, speaking, hushed, devices, sharer, stream, join, leave, mute, hush, pickMic, pickSpeaker, shareScreen, stopSharing]);
}
