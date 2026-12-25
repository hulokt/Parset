import '@fontsource-variable/geist';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { Logo } from './Logo';

export const Thumbnail = () => <AbsoluteFill style={{ background: 'linear-gradient(160deg, #141a2b, #0b0d12 60%)', font: '500 40px "Geist Variable", sans-serif', color: '#fff', overflow: 'hidden' }}>
  <div style={{ position: 'absolute', left: 110, top: 96 }}><Logo height={104} /></div>
  <div style={{ position: 'absolute', left: 110, top: 250, fontSize: 84, fontWeight: 600, letterSpacing: '-.035em' }}>A tour of my SAT prep website</div>
  <div style={{ position: 'absolute', right: 110, top: 118, fontSize: 44, color: '#aeb6c8' }}>parset.org</div>
  <Img src={staticFile('thumb.png')} style={{ position: 'absolute', left: 110, top: 420, width: 1700, borderRadius: 26, boxShadow: '0 0 0 1.5px #ffffff26, 0 50px 120px -30px #000' }} />
</AbsoluteFill>;
