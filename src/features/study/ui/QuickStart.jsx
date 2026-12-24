// The ways in for someone without a plan yet.
import { Link } from 'react-router-dom';
import { routes } from '../../../app/routes';
import { ArrowRight } from '../../../components/ui/icons';

const times = (count, render) => Array.from({ length: count }, (_, index) => render(index));
const ART = {
  check: <span className="quick-bars">{[44, 62, 34, 70, 52, 76, 40, 58].map(height => <i key={height} style={{ height }} />)}</span>,
  five: <span className="quick-five">{times(5, index => <i key={index}>{index + 1}</i>)}</span>,
  bank: <span className="quick-bank">{times(3, index => <i key={index}><b /></i>)}</span>,
  together: <span className="quick-people">{[['A', '#2f5be7'], ['J', '#0c7a5b'], ['M', '#b4530a'], ['+', '#14161d']].map(([letter, color]) => <i key={letter} style={{ background: color }}>{letter}</i>)}</span>,
};

function Card({ art, title, text, ...props }) {
  const Tag = props.to ? Link : 'button';
  return <li><Tag {...(!props.to && { type: 'button' })} {...props}><span className="quick-art" data-art={art} aria-hidden="true">{ART[art]}</span><span className="quick-copy"><strong>{title}</strong><small>{text}</small><i aria-hidden="true"><ArrowRight /></i></span></Tag></li>;
}

export default function QuickStart({ disabled, onCheck, onFive }) {
  return <section className="home-quick" aria-labelledby="home-quick"><h2 id="home-quick" className="ps-h2">Or jump straight in</h2><ul>
    <Card art="check" title="Starting check" text="16 questions across all eight topics" disabled={disabled} onClick={onCheck} />
    <Card art="five" title="Try five questions" text="A quick mix, about ten minutes" disabled={disabled} onClick={onFive} />
    <Card art="bank" title="Question Bank" text="Choose the topic and difficulty" to={routes.selector} />
    <Card art="together" title="Study Together" text="Open a room with friends" to={routes.studyTogether} />
  </ul></section>;
}
