const root = `${import.meta.env.BASE_URL}images/homepage/`;
// The static host caches screenshots as immutable for a year.
const screenshot = name => `${root}${name}.webp?v=parset-logo`;

/** A real app screen in a tablet frame, or a phone frame on small screens. The frame never covers the picture. */
export default function Screen({ name, phone = name, alt = '', plain = false, className = '', ...props }) {
  const wide = name.startsWith('step-') ? name : `screen-${name}`, small = `phone-${phone}`;
  const [width, height] = name.startsWith('step-') && name !== 'step-timed' ? [1770, 1335] : [2160, 1350];
  return <span className={`device ${className}`} data-plain={plain || undefined} {...props}><picture>
    <source media="(max-width: 700px)" srcSet={screenshot(small)} width={780} height={1560} />
    <img src={screenshot(wide)} width={width} height={height} alt={alt && `${alt}. Sample data.`} loading="lazy" decoding="async" draggable={false} />
  </picture></span>;
}
