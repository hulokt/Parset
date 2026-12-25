import '@fontsource-variable/geist';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { Logo } from '../../../src/Logo';

export const Thumbnail = () => <AbsoluteFill style={{ background: '#e9edf8', font: '500 40px "Geist Variable", sans-serif', color: '#0e1116' }}>
  <div style={{ position: 'absolute', left: 110, top: 90 }}><Logo height={84} /></div>
  <div style={{ position: 'absolute', left: 110, top: 225, fontSize: 80, fontWeight: 600, letterSpacing: '-.04em' }}>Product walkthrough</div>
  <div style={{ position: 'absolute', left: 110, top: 345, color: '#4a5060' }}>SAT prep web app · parset.org</div>
  <Img src={staticFile('thumb.png')} style={{ position: 'absolute', left: 110, top: 460, width: 1700, borderRadius: 24, boxShadow: '0 40px 90px -30px #0e111666' }} />
</AbsoluteFill>;
