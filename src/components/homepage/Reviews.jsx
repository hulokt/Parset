import { useState } from 'react';
import { ArrowLeft, ArrowRight, Star } from '../ui/publicIcons';
import { testimonials } from '../../publicSite/testimonials';
import { FocusText } from './HomeEffects';

const FIRST = Math.max(0, testimonials.findIndex(review => review.name === 'Jessica P.'));
const Stars = ({ count }) => <span className="home-stars" role="img" aria-label={`${count} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} weight="fill" data-off={index >= count || undefined} aria-hidden="true" />)}</span>;

/** One person at a time. Every quote keeps its place in the same spot, so the page never jumps. */
export default function Reviews() {
  const [at, setAt] = useState(FIRST), count = testimonials.length;
  if (!count) return null;
  const step = by => setAt((at + by + count) % count);
  return <section className="home-section home-voices" id="testimonials" aria-labelledby="reviews-title"><div className="home-wrap">
    <FocusText id="reviews-title" text="From students and educators" />
    <div className="voices">
      <div className="voices__quotes" aria-live="polite">{testimonials.map((review, index) => <figure key={review.name} data-on={index === at || undefined} aria-hidden={index !== at}>
        <Stars count={review.stars} /><blockquote>“{review.quote}”</blockquote><figcaption><b>{review.name}</b>{review.title}</figcaption></figure>)}</div>
      <div className="voices__bar"><button type="button" className="voices__step" aria-label="Previous review" onClick={() => step(-1)}><ArrowLeft aria-hidden="true" /></button>
        <ul>{testimonials.map((review, index) => <li key={review.name}><button type="button" aria-pressed={index === at} aria-label={`Read the review by ${review.name}`} onClick={() => setAt(index)}>{review.avatar}</button></li>)}</ul>
        <button type="button" className="voices__step" aria-label="Next review" onClick={() => step(1)}><ArrowRight aria-hidden="true" /></button></div>
    </div>
    <p className="home-voices__note">Each review describes one person’s experience. Results differ from student to student.</p>
  </div></section>;
}
