import React, { useId } from "react";
import { score, sessions, subjects } from "./performanceSample";

const total = sessions.reduce((sum, session) => sum + session.attempted, 0);
const average = Math.round(sessions.reduce((sum, session) => sum + session.accuracy, 0) / sessions.length * 100);
const maxAttempts = Math.max(...sessions.map(({ attempted }) => attempted));
const start = 12;
const spacing = 24;
const last = start + (sessions.length - 1) * spacing;
const trend = sessions.map(({ accuracy }, index) => {
  const x = start + index * spacing;
  const y = 43 - (accuracy - 0.6) * 140;
  return `${index === 0 ? "M" : "L"}${x} ${y}`;
}).join(" ");

function MetricCard({ series, title, value, unit, detail, chartLabel, children }) {
  return (
    <div className="ti-metric-card" data-series={series}>
      <dt>{title}</dt>
      <dd>
        <span className="ti-metric-stat">
          <strong>{value}{unit && <small>{unit}</small>}</strong>
          <span>{detail}</span>
        </span>
        <span className="ti-metric-visual" role="img" aria-label={chartLabel}>
          {children}
          <span className="ti-metric-scale" aria-hidden="true">
            {sessions.map((_, index) => <span key={index}>{index + 1}</span>)}
          </span>
        </span>
      </dd>
    </div>
  );
}

export default function PerformanceMetrics() {
  const fill = useId();

  return (
    <dl className="ti-metric-grid" aria-label="Illustrative practice metrics">
      <MetricCard series="score" title="Average score"
        value={average} unit="%" detail="Completed quizzes" chartLabel="Average score in each sample session">
        <svg viewBox={`0 0 ${last + start} 52`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={fill} x2="0%" y2="100%">
            <stop stopColor="currentColor" stopOpacity=".19" />
            <stop offset="100%" stopColor="currentColor" stopOpacity=".01" />
          </linearGradient></defs>
          <path d={`${trend} L${last} 51 H${start} Z`} fill={`url(#${fill})`} />
          <path d={trend} fill="none" stroke="currentColor" strokeWidth="2.25"
            strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </MetricCard>
      <MetricCard series="questions" title="Questions answered"
        value={total} detail="Across both SAT sections" chartLabel="Questions answered by subject in each sample session">
        <span className="ti-metric-bars" aria-hidden="true">
          {sessions.map(({ mathAttempted, readingAttempted }, index) => (
            <span className="ti-metric-track" key={index}>
              <span style={{ height: `${mathAttempted / maxAttempts * 100}%` }} />
              <span style={{ height: `${readingAttempted / maxAttempts * 100}%` }} />
            </span>
          ))}
        </span>
      </MetricCard>
      <MetricCard series="sessions" title="Completed sessions"
        value={sessions.length} detail="Accuracy by session" chartLabel="The range between Math and Reading and Writing accuracy in each sample session">
        <span className="ti-metric-bars ti-metric-ranges" aria-hidden="true">
          {sessions.map((_, index) => {
            const scores = subjects.map(({ answers }) => score(answers[index]));
            const low = Math.min(...scores);
            const high = Math.max(...scores);
            return (
              <span className="ti-metric-track" key={index}>
                <span style={{ "--range-start": `${(low - 50) * 2}%`, "--range-length": `${(high - low) * 2}%` }} />
              </span>
            );
          })}
        </span>
      </MetricCard>
    </dl>
  );
}
