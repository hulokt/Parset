// Timed drill wizard — picks random unattempted questions matching section and focus.
import React, { useMemo, useState } from 'react';

import { AnimatePresence, motion } from 'framer-motion';

import {

  DRILL_MIXED,

  DRILL_RANDOM,

  applyDrillFilters,

  buildDrillDomainOptions,

  buildDrillQuizTitle,

  defaultDrillDomainsForSection,

  drillCategoriesFromQuestions,

  drillSectionChoices,

  drillSectionDisplayLabel,

  formatDrillDomainsLabel,

  filterUnattemptedQuestions,

  pickRandomQuestions,

  SAT_SECTIONS,

} from '../lib/drillUtils';

import { hydrateFullQuestionsInOrderForQuiz } from '../lib/questionDetailFetch';



const STEPS = ['Section', 'Focus', 'Difficulty', 'Length', 'Confirm'];



const DEFAULTS = {

  section: DRILL_MIXED,

  selectedDomains: [],

  difficulty: DRILL_RANDOM,

  drillMinutes: 10,

  lengthPreset: 10,

  customMinutes: 12,

  questionCount: 10,

};



const LENGTH_PRESETS = [

  { minutes: 5, label: '5 min', hint: 'Quick burst' },

  { minutes: 10, label: '10 min', hint: 'Default pace' },

  { minutes: 15, label: '15 min', hint: 'More reps' },

  { minutes: 'custom', label: 'Custom', hint: 'Set your own' },

];

const DIFFICULTY_OPTIONS = [

  { id: DRILL_RANDOM, label: 'Random', hint: 'Any difficulty' },

  { id: 'Easy', label: 'Easy', hint: 'Warm up' },

  { id: 'Medium', label: 'Medium', hint: 'Standard' },

  { id: 'Hard', label: 'Hard', hint: 'Push yourself' },

];



function ChoiceCard({ selected, onClick, title, hint, disabled = false }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`tl-choice-card${selected ? ' is-selected' : ''}`}
    >
      <span className="tl-choice-card__title">{title}</span>
      {hint ? <span className="tl-choice-card__hint">{hint}</span> : null}
    </button>
  );
}



const slideVariants = {
  enter: { opacity: 0 },
  center: { opacity: 1 },
  exit: { opacity: 0 },
};



const DrillsPage = ({

  questions = [],

  questionBankAnswerSummary = null,

  onStartDrill,

}) => {

  const [step, setStep] = useState(1);

  const [section, setSection] = useState(DEFAULTS.section);

  const [selectedDomains, setSelectedDomains] = useState(DEFAULTS.selectedDomains);

  const [difficulty, setDifficulty] = useState(DEFAULTS.difficulty);

  const [drillMinutes, setDrillMinutes] = useState(DEFAULTS.drillMinutes);

  const [lengthPreset, setLengthPreset] = useState(DEFAULTS.lengthPreset);

  const [customMinutes, setCustomMinutes] = useState(DEFAULTS.customMinutes);

  const [questionCount, setQuestionCount] = useState(DEFAULTS.questionCount);

  const [isStarting, setIsStarting] = useState(false);

  const [statusMessage, setStatusMessage] = useState('');



  const domainOptionGroups = useMemo(
    () => buildDrillDomainOptions(questions, section),
    [questions, section],
  );

  // Drills only draw from questions the student has never answered in a completed quiz.
  const unattemptedPool = useMemo(

    () => filterUnattemptedQuestions(questions, questionBankAnswerSummary),

    [questions, questionBankAnswerSummary],

  );



  const matchingPool = useMemo(

    () => applyDrillFilters(unattemptedPool, { section, domains: selectedDomains, difficulty }),

    [unattemptedPool, section, selectedDomains, difficulty],

  );



  const availableCount = matchingPool.length;



  const resetForm = () => {

    setStep(1);

    setSection(DEFAULTS.section);

    setSelectedDomains(DEFAULTS.selectedDomains);

    setDifficulty(DEFAULTS.difficulty);

    setDrillMinutes(DEFAULTS.drillMinutes);

    setLengthPreset(DEFAULTS.lengthPreset);

    setCustomMinutes(DEFAULTS.customMinutes);

    setQuestionCount(DEFAULTS.questionCount);

    setStatusMessage('');

  };



  // Re-filter at launch so step changes cannot drift from the final pool.
  const launchDrill = async (config) => {

    if (!onStartDrill) return;

    const {

      section: sec,

      domains: dom,

      difficulty: diff,

      minutes,

      count,

    } = config;



    const pool = applyDrillFilters(unattemptedPool, {

      section: sec,

      domains: dom,

      difficulty: diff,

    });



    if (pool.length === 0) {

      setStatusMessage('No unattempted questions match. Try broadening your focus areas.');

      return;

    }



    const requested = Math.max(1, Number(count) || 10);

    const take = Math.min(requested, pool.length);

    const picked = pickRandomQuestions(pool, take);



    if (picked.length < requested) {

      setStatusMessage(`Starting with ${picked.length} question${picked.length === 1 ? '' : 's'} — that is all that match.`);

    } else {

      setStatusMessage('');

    }



    setIsStarting(true);

    try {

      const ordered = picked.map((p) => ({

        id: p.id,

        origin: p.origin === 'catalog' ? 'catalog' : 'user',

      }));

      const full = await hydrateFullQuestionsInOrderForQuiz(ordered);

      if (!full.length) {

        setStatusMessage('Could not load question details. Please try again.');

        return;

      }



      const mins = Math.max(1, Number(minutes) || 10);

      await onStartDrill(full, {

        quizTitle: buildDrillQuizTitle({ section: sec, drillMinutes: mins }),

        quizType: 'drill',

        startedFrom: 'drills',

        timeLimitSeconds: mins * 60,

        categories: drillCategoriesFromQuestions(picked),

      });

    } finally {

      setIsStarting(false);

    }

  };



  const handleConfirmStart = () => {

    const minutes = lengthPreset === 'custom' ? customMinutes : drillMinutes;

    void launchDrill({

      section,

      domains: selectedDomains,

      difficulty,

      minutes,

      count: questionCount,

    });

  };



  const goNext = () => {
    if (step === 1) {
      setSelectedDomains(defaultDrillDomainsForSection(questions, section));
    }
    if (step === 4) {
      const minutes = lengthPreset === 'custom' ? customMinutes : drillMinutes;
      setDrillMinutes(minutes);
    }
    setStep((s) => Math.min(5, s + 1));
  };



  const goBack = () => {

    setStep((s) => Math.max(1, s - 1));

  };



  const sectionLabel = drillSectionDisplayLabel(section);

  const domainLabel = formatDrillDomainsLabel(selectedDomains, section);

  const toggleDomain = (domainName) => {
    setSelectedDomains((prev) =>
      prev.includes(domainName) ? prev.filter((d) => d !== domainName) : [...prev, domainName],
    );
  };

  const mathEmpty =
    section === SAT_SECTIONS.MATH &&
    domainOptionGroups.every((g) => g.options.every((o) => o.disabled));
  const step2Blocked = step === 2 && (mathEmpty || selectedDomains.length === 0);



  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden" style={{ background: 'var(--paper)' }}>
      <div
        className="page-hero flex-shrink-0"
        style={{ margin: 0, padding: 'var(--shell-pad-y) var(--shell-pad-x)' }}
      >
        <div>
          <span className="eyebrow">Study · Practice drills</span>
          <h1 className="headline-lg">
            Ten-minute <em>sprints</em>.
          </h1>
          <p style={{ maxWidth: 480, margin: 0 }}>
            Fresh questions you have not attempted — timed, scored, and saved to your history.
          </p>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-4 pb-6 pt-2 sm:px-6">
        <div className="tl-drills-workspace mx-auto flex min-h-0 w-full min-w-0 flex-1 flex-col">
          <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
            <p className="app-eyebrow mb-0">
              Step {step} of 5 · {STEPS[step - 1]}
            </p>
            <button type="button" className="app-btn-ghost shrink-0" style={{ height: 32, fontSize: 12 }} onClick={resetForm}>
              Reset
            </button>
          </div>

          <div className="tl-drills-progress mb-4 shrink-0" aria-hidden>
            {STEPS.map((label, i) => (
              <div
                key={label}
                className={`tl-drills-progress__seg${i + 1 < step ? ' is-done' : ''}${i + 1 === step ? ' is-current' : ''}`}
              />
            ))}
          </div>

          <div className="tl-drills-step-scroll overflow-x-hidden">
              <AnimatePresence mode="wait">
                <motion.div
                  key={step}
                  className="min-w-0"
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.18, ease: 'easeOut' }}
                >

                  {step === 1 && (
                    <div>
                      <p className="app-body mb-3" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>
                        What do you want to practice?
                      </p>
                      <div className="grid gap-2">

                        {drillSectionChoices().map(({ id, label, hint }) => (

                          <ChoiceCard

                            key={id}

                            selected={section === id}

                            title={label}

                            hint={hint}

                            onClick={() => setSection(id)}

                          />

                        ))}

                      </div>

                    </div>

                  )}



                  {step === 2 && (
                    <div>
                      <p className="app-body mb-1" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>
                        Choose focus areas
                      </p>
                      <p className="app-body mb-3" style={{ fontSize: 13, color: 'var(--muted)' }}>
                        Uncheck any area to narrow your drill. All areas are selected by default.
                      </p>
                      {mathEmpty ? (
                        <p className="app-body" style={{ fontSize: 14, color: 'var(--muted)' }}>
                          No Math questions are available yet.
                        </p>
                      ) : (
                        <div
                          className={`tl-drills-domain-grid grid gap-4${section === DRILL_MIXED ? ' md:grid-cols-2 md:items-start' : ''}`}
                        >
                          {domainOptionGroups.map((group) => (
                            <div key={group.section}>
                              {section === DRILL_MIXED ? (
                                <p
                                  className="app-eyebrow mb-2"
                                  style={{ fontSize: 11, color: 'var(--muted)' }}
                                >
                                  {drillSectionDisplayLabel(group.section)}
                                </p>
                              ) : null}
                              <div className="grid gap-2">
                                {group.options.map(({ name: domainName, availableCount, disabled }) => {
                                  const checked = selectedDomains.includes(domainName);
                                  return (
                                    <label
                                      key={domainName}
                                      className={`tl-choice-card tl-choice-card--checkbox${checked ? ' is-selected' : ''}${disabled ? ' is-disabled' : ''}`}
                                      style={{
                                        cursor: disabled ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'flex-start',
                                        gap: 10,
                                        opacity: disabled ? 0.55 : 1,
                                      }}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        disabled={disabled}
                                        onChange={() => !disabled && toggleDomain(domainName)}
                                        style={{ marginTop: 3 }}
                                      />
                                      <span className="tl-choice-card__title">
                                        {domainName}
                                        {disabled ? (
                                          <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 6 }}>
                                            (0 available)
                                          </span>
                                        ) : availableCount > 0 ? (
                                          <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 6 }}>
                                            ({availableCount} available)
                                          </span>
                                        ) : null}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                          {selectedDomains.length === 0 ? (
                            <p className="app-body" style={{ fontSize: 13, color: 'var(--accent)' }}>
                              Choose at least one focus area to continue.
                            </p>
                          ) : null}
                        </div>
                      )}
                    </div>
                  )}



                  {step === 3 && (
                    <div>
                      <p className="app-body mb-3" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>
                        How hard should it feel?
                      </p>
                      <div className="grid grid-cols-2 gap-2">

                        {DIFFICULTY_OPTIONS.map(({ id, label, hint }) => (

                          <ChoiceCard

                            key={id}

                            selected={difficulty === id}

                            title={label}

                            hint={hint}

                            onClick={() => setDifficulty(id)}

                          />

                        ))}

                      </div>

                    </div>

                  )}



                  {step === 4 && (
                    <div>
                      <p className="app-body mb-3" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>
                        How long is your drill?
                      </p>
                      <div className="grid grid-cols-2 gap-2">

                        {LENGTH_PRESETS.map(({ minutes, label, hint }) => (

                          <ChoiceCard

                            key={String(minutes)}

                            selected={lengthPreset === minutes}

                            title={label}

                            hint={hint}

                            onClick={() => {

                              setLengthPreset(minutes);

                              if (minutes !== 'custom') setDrillMinutes(minutes);

                            }}

                          />

                        ))}

                      </div>

                      {lengthPreset === 'custom' && (

                        <div className="pt-2">

                          <label className="app-label app-label--tight">Custom minutes</label>

                          <input

                            type="number"

                            min={1}

                            max={90}

                            className="app-input w-full mt-1"

                            value={customMinutes}

                            onChange={(e) => setCustomMinutes(Number(e.target.value))}

                          />

                        </div>

                      )}

                      <div className="pt-2">

                        <label className="app-label app-label--tight">Number of questions</label>

                        <div className="flex items-center gap-3 mt-1">

                          <button type="button" className="app-btn-ghost" style={{ width: 36, height: 36 }} onClick={() => setQuestionCount((c) => Math.max(1, c - 1))}>−</button>

                          <span style={{ fontFamily: 'var(--font-display)', fontSize: 22, minWidth: 32, textAlign: 'center' }}>{questionCount}</span>

                          <button type="button" className="app-btn-ghost" style={{ width: 36, height: 36 }} onClick={() => setQuestionCount((c) => Math.min(50, c + 1))}>+</button>

                        </div>

                      </div>

                    </div>

                  )}



                  {step === 5 && (
                    <div>
                      <p className="app-body mb-3" style={{ fontSize: 14, color: 'var(--ink-soft)' }}>
                        Ready when you are
                      </p>
                      <dl className="mt-4 text-sm" style={{ color: 'var(--ink)' }}>
                        {[
                          ['Section', sectionLabel],
                          ['Focus areas', domainLabel],
                          ['Difficulty', difficulty === DRILL_RANDOM ? 'Random' : difficulty],

                          ['Length', `${lengthPreset === 'custom' ? customMinutes : drillMinutes} min`],

                          ['Questions', String(questionCount)],

                          ['Unattempted matches', String(availableCount)],

                        ].map(([k, v]) => (

                          <div key={k} className="flex justify-between gap-4 py-2" style={{ borderBottom: '1px solid var(--line)' }}>

                            <dt style={{ color: 'var(--muted)' }}>{k}</dt>

                            <dd style={{ fontWeight: 600, textAlign: 'right' }}>{v}</dd>

                          </div>

                        ))}

                      </dl>

                      {availableCount === 0 && (

                        <p style={{ fontSize: 13, color: 'var(--accent)' }}>No unattempted questions match — go back and broaden your choices.</p>

                      )}

                      {availableCount > 0 && availableCount < questionCount && (

                        <p style={{ fontSize: 13, color: 'var(--muted)' }}>

                          Only {availableCount} available — drill will start with {availableCount}.

                        </p>

                      )}

                      {statusMessage && (
                        <p style={{ fontSize: 13, color: 'var(--accent)' }}>{statusMessage}</p>
                      )}
                    </div>
                  )}

                </motion.div>

              </AnimatePresence>
          </div>

          <div
            className={`tl-drills-footer-bar ${step > 1 ? 'tl-drills-footer--between' : 'tl-drills-footer--end'}`}
          >
            {step > 1 ? (
              <button type="button" className="app-btn-ghost" style={{ height: 40, padding: '0 18px' }} onClick={goBack}>
                Back
              </button>
            ) : (
              <span aria-hidden="true" />
            )}
            {step === 5 ? (
              <button
                type="button"
                className="app-btn-primary"
                style={{ height: 40, padding: '0 22px' }}
                disabled={isStarting || availableCount === 0}
                onClick={handleConfirmStart}
              >
                {isStarting ? 'Starting…' : 'Start'}
              </button>
            ) : (
              <button
                type="button"
                className="app-btn-primary"
                style={{ height: 40, padding: '0 22px' }}
                disabled={step2Blocked}
                onClick={goNext}
              >
                Next
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

};



export default DrillsPage;

