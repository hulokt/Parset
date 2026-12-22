// Small drawings for the choices in the quiz, schedule and export dialogs.
const line = { stroke: 'var(--ps-line-strong)', strokeWidth: 5, strokeLinecap: 'round' };
const Frame = ({ children, w = 176, h = 112 }) => <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none">{children}</svg>;
const tick = { stroke: '#fff', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' };

export const PracticeArt = () => <Frame>
  <rect x="1" y="6" width="174" height="30" rx="10" fill="var(--ps-raised)" stroke="var(--ps-line-strong)" /><circle cx="18" cy="21" r="7" stroke="var(--ps-blank)" strokeWidth="1.5" /><path d="M36 21h84" {...line} />
  <rect x="1" y="42" width="174" height="30" rx="10" fill="var(--ps-correct-soft)" stroke="var(--ps-correct)" strokeWidth="1.5" /><circle cx="18" cy="57" r="8" fill="var(--ps-correct)" /><path d="m14.500 57.200 2.500 2.500 4.500-5" {...tick} /><path d="M36 57h104" {...line} stroke="var(--ps-correct-3)" />
  <rect x="1" y="78" width="174" height="30" rx="10" fill="var(--ps-raised)" stroke="var(--ps-line-strong)" /><circle cx="18" cy="93" r="7" stroke="var(--ps-blank)" strokeWidth="1.5" /><path d="M36 93h62" {...line} />
</Frame>;
export const TestArt = () => <Frame>
  <rect x="1" y="1" width="174" height="110" rx="14" fill="var(--ps-raised)" stroke="var(--ps-line-strong)" />
  <circle cx="50" cy="56" r="28" stroke="var(--ps-ramp-0)" strokeWidth="9" /><circle cx="50" cy="56" r="28" stroke="var(--ps-correct)" strokeWidth="9" strokeLinecap="round" strokeDasharray="138 176" transform="rotate(-90 50 56)" />
  {[34, 56, 78].map((y, index) => <g key={y}><circle cx="102" cy={y} r="5" fill={index === 1 ? 'var(--ps-incorrect)' : 'var(--ps-correct)'} /><path d={`M118 ${y}h${[38, 30, 42][index]}`} {...line} /></g>)}
</Frame>;
const Dial = ({ children }) => <Frame w={116} h={116}><circle cx="58" cy="62" r="46" fill="var(--ps-raised)" stroke="var(--ps-line-strong)" strokeWidth="1.500" />{Array.from({ length: 12 }, (_, index) => <path key={index} d="M58 22v5" stroke="var(--ps-blank)" strokeWidth="2" strokeLinecap="round" transform={`rotate(${index * 30} 58 62)`} />)}{children}</Frame>;
export const StopwatchArt = () => <Dial><path d="M50 6h16M58 6v9" stroke="var(--ps-ink)" strokeWidth="4" strokeLinecap="round" /><path d="M58 62V36" stroke="var(--ps-brand)" strokeWidth="4" strokeLinecap="round" transform="rotate(52 58 62)" /><circle cx="58" cy="62" r="5" fill="var(--ps-ink)" /></Dial>;
export const CountdownArt = () => <Dial><path d="M58 62V30a32 32 0 1 1-30.400 42Z" fill="var(--ps-brand-soft-hover)" /><path d="M58 62V30M58 62 27.600 72" stroke="var(--ps-brand)" strokeWidth="4" strokeLinecap="round" /><circle cx="58" cy="62" r="5" fill="var(--ps-ink)" /></Dial>;
export const SheetArt = ({ answers }) => <Frame w={96} h={118}>
  <rect x="1" y="1" width="94" height="116" rx="8" fill="var(--ps-raised)" stroke="var(--ps-line-strong)" /><path d="M14 18h30" stroke="var(--ps-ink)" strokeWidth="5" strokeLinecap="round" /><path d="M14 32h66M14 42h52" {...line} strokeWidth="4" />
  {[58, 70, 82].map((y, index) => <g key={y}><circle cx="18" cy={y} r="4" fill={answers && index === 1 ? 'var(--ps-correct)' : 'none'} stroke={answers && index === 1 ? 'var(--ps-correct)' : 'var(--ps-blank)'} strokeWidth="1.500" /><path d={`M30 ${y}h${[34, 44, 26][index]}`} {...line} strokeWidth="4" /></g>)}
  {answers ? <><rect x="10" y="94" width="76" height="15" rx="4" fill="var(--ps-correct-soft)" /><path d="M17 101.500h48" stroke="var(--ps-correct)" strokeWidth="3.500" strokeLinecap="round" /></> : <path d="M14 101h40" {...line} strokeWidth="4" />}
</Frame>;
export const TableArt = () => <Frame w={132} h={104}><rect x="1" y="1" width="130" height="102" rx="10" fill="var(--ps-raised)" stroke="var(--ps-line-strong)" /><path d="M1 11A10 10 0 0 1 11 1h110a10 10 0 0 1 10 10v12H1Z" fill="var(--ps-correct-soft)" />
  <path d="M1 23h130M1 43h130M1 63h130M1 83h130M36 1v102M88 1v102" stroke="var(--ps-line-strong)" />{[33, 53, 73, 93].map((y, index) => <path key={y} d={`M12 ${y}h12M48 ${y}h${[26, 18, 30, 22][index]}M100 ${y}h18`} {...line} strokeWidth="4" />)}</Frame>;
