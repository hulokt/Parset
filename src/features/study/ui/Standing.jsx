// What we know about the eight topics, with practice and report kept apart.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { routes } from '../../../app/routes';
import { OutcomeBar } from '../../../components/charts';
import { Collapse } from '../../../components/ui/controls';
import { ChevronDown } from '../../../components/ui/icons';
import { MATH, READING } from '../taxonomy';
import { BandBar, plural, reportName, shortDay } from './bits';

export const STATUS = { unknown: 'No answers yet', early: 'Too early to say', weak: 'Needs work', developing: 'Getting there', strong: 'Strong' };
const CONFLICT = { practice_lower: 'Your recent practice is lower than your report. A few more questions will settle it.', practice_higher: 'Your recent practice is higher than your report. We follow your practice.' };

export default function Standing({ study }) {
  const { profile, report } = study, [open, setOpen] = useState(null), bands = profile.domains.some(domain => domain.report?.band);
  return <section className="ps-section standing"><div className="ps-section__head"><div><h2 className="ps-h2">Your topics</h2><p className="ps-body">{profile.totals.graded ? `From your first try at ${plural(profile.totals.graded, 'question')}${profile.last ? `, up to ${shortDay(profile.last)}` : ''}.` : 'Your answers will fill this in.'}{bands ? ` Bars with seven steps come from your ${reportName(report)} report${report.test_date ? `, ${shortDay(report.test_date, { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}.` : ''}</p></div><Link className="ps-link" to={routes.analytics}>Open Analytics</Link></div>
    <div className="standing__sections">{[READING, MATH].map(section => <div key={section}><h3>{section}</h3><ul>{profile.domains.filter(domain => domain.section === section).map(domain => { const id = `standing-${domain.name.replace(/\W+/g, '-')}`, shown = open === domain.name; return <li key={domain.name}>
      <button type="button" aria-expanded={shown} aria-controls={id} onClick={() => setOpen(shown ? null : domain.name)}><span className="standing__name"><strong>{domain.name}</strong><small data-status={domain.status}>{STATUS[domain.status]}{domain.graded ? `, ${domain.correct} of ${domain.graded} right` : domain.report?.band ? `. Band ${domain.report.band} of 7 on your report` : ''}</small></span>
        <span className="standing__marks">{domain.graded > 0 && <OutcomeBar correct={domain.correct} incorrect={domain.graded - domain.correct} />}{domain.report?.band && <BandBar domain={domain.name} band={domain.report.band} assessment={report.assessment} />}</span><ChevronDown className="ps-chevron" aria-hidden="true" /></button>
      <Collapse open={shown} id={id}>{shown && <div className="standing__skills">{domain.conflict && <p className="ps-notice">{CONFLICT[domain.conflict]}</p>}<ul>{domain.skills.map(skill => <li key={skill.name}><span>{skill.name}</span><small data-status={skill.status}>{STATUS[skill.status]}{skill.graded ? `, ${skill.correct} of ${skill.graded}` : ''}</small></li>)}</ul><p className="ps-small">{domain.coverage.measured} of {domain.coverage.total} skills tried{domain.repeats ? `. ${plural(domain.repeats, 'repeat answer')} not counted here` : ''}.</p></div>}</Collapse></li>; })}</ul></div>)}</div>
  </section>;
}
