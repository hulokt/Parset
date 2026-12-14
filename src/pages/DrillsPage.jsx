// Timed drill wizard — picks random unattempted questions matching section and focus.
import React, { useMemo, useRef, useState } from 'react';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, BookOpen, Calculator, Check, Clock3, Layers2, ListChecks, RotateCcw } from 'lucide-react';
import { StudyHeader, StudyRadioRow } from '../components/quiz/StudyUi';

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



const STEPS = ['Section', 'Focus areas', 'Difficulty', 'Duration', 'Confirm'];
const SECTION_OPTIONS = {
  [DRILL_MIXED]: { icon: Layers2, description: 'Practice across both SAT sections.' },
  [SAT_SECTIONS.READING_WRITING]: { icon: BookOpen, description: 'Build reading, analysis, and writing skills.' },
  [SAT_SECTIONS.MATH]: { icon: Calculator, description: 'Practice SAT math concepts and problem solving.' },
};



const DEFAULTS = {

  section: DRILL_MIXED,

  selectedDomains: [],

  difficulty: DRILL_RANDOM,

  drillMinutes: 10,

  lengthPreset: 10,

  customMinutes: 12,

  questionCount: 10,

};



const LENGTH_PRESETS = [5, 10, 15, 'custom'];
const DIFFICULTY_OPTIONS = [DRILL_RANDOM, 'Easy', 'Medium', 'Hard'];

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
  const startPending = useRef(false);
  const reduceMotion = useReducedMotion();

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
    focusSectionRef.current = null;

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



    if (startPending.current) return;
    startPending.current = true;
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

    } catch {
      setStatusMessage('The drill could not start. Your settings are still here. Try again.');
    } finally {
      startPending.current = false;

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



  const focusSectionRef = useRef(null);
  const goNext = () => {
    if (step === 1 && focusSectionRef.current !== section) {
      focusSectionRef.current = section;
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



  const minutes = lengthPreset === 'custom' ? customMinutes : drillMinutes;
  const validDuration = Number.isInteger(minutes) && minutes >= 1 && minutes <= 90;
  const resultCount = Math.min(questionCount, availableCount);
  const activeSection = section === DRILL_MIXED ? 'All sections' : sectionLabel;
  const summaryFields = [
    ['Section', activeSection],
    ...(step >= 2 ? [['Focus areas', domainLabel]] : []),
    ...(step >= 3 ? [['Difficulty', difficulty === DRILL_RANDOM ? 'All difficulties' : difficulty]] : []),
    ...(step >= 4 ? [['Duration', validDuration ? minutes + ' min' : 'Enter 1 to 90 min'], ['Questions', questionCount.toLocaleString()]] : []),
  ];
  const stepHeading = ['Choose a section', 'Focus areas', 'Difficulty', 'Duration', 'Confirm'][step - 1];

  return (
    <div className="study-surface study-drills">
      <StudyHeader title="Practice Drills" description="Build a timed drill from questions you have not attempted." />
      <div className="study-drill-frame">
        <div className="study-drill-scroll">
          <div className="drill-config">
            <ol className="drill-progress" aria-label="Drill setup progress">
              {STEPS.map((label, index) => <li key={label} aria-current={index === step - 1 ? 'step' : undefined} data-complete={index < step - 1}>
                <span>{index < step - 1 ? <Check size={14} aria-label="Completed" /> : index + 1}</span><span>{label}</span>
              </li>)}
            </ol>
            <div className="drill-step-heading-row">
              <h2 className="drill-step-heading" aria-live="polite">{stepHeading}</h2>
              <button type="button" className="app-btn-ghost" disabled={isStarting} onClick={resetForm}><RotateCcw size={15} aria-hidden="true" />Reset</button>
            </div>
            <AnimatePresence mode="wait">
              <motion.div key={step} variants={slideVariants} initial="enter" animate="center" exit="exit"
                transition={{ duration: reduceMotion ? 0 : 0.15, ease: 'easeOut' }} className="drill-step-content">

                {step === 1 && <fieldset className="drill-section-choices">
                  <legend className="sr-only">SAT section</legend>
                  {drillSectionChoices().map(({ id, label }) => (
                    <StudyRadioRow key={id} name="drill-section" checked={section === id} onChange={() => setSection(id)}
                      title={id === DRILL_MIXED ? 'All sections' : label} {...SECTION_OPTIONS[id]} />
                  ))}
                </fieldset>}

                {step === 2 && <div>
                  <p className="drill-field-hint">Keep the areas you want to practice. Counts show matching unattempted questions.</p>
                  <div className="drill-focus-groups" data-mixed={domainOptionGroups.length > 1}>
                  {domainOptionGroups.map(group => <fieldset className="drill-focus-group" key={group.section}>
                    <legend>{drillSectionDisplayLabel(group.section)}</legend>
                    {group.options.map(({ name, availableCount: count, disabled }) => <label className="drill-focus-row" key={name}>
                      <input type="checkbox" checked={selectedDomains.includes(name)} disabled={disabled} onChange={() => toggleDomain(name)} />
                      <span>{name}</span><span className="drill-focus-count" aria-label={count + ' available'}>{count.toLocaleString()}</span>
                    </label>)}
                  </fieldset>)}
                  </div>
                  {step2Blocked && <p className="drill-field-hint" role="status">{mathEmpty ? 'No Math questions are available.' : 'Choose at least one focus area to continue.'}</p>}
                </div>}

                {step === 3 && <fieldset className="drill-difficulty-choices">
                  <legend className="sr-only">Difficulty</legend>
                  {DIFFICULTY_OPTIONS.map(option => <StudyRadioRow key={option} name="drill-difficulty" checked={difficulty === option}
                    onChange={() => setDifficulty(option)} title={option === DRILL_RANDOM ? 'All difficulties' : option} />)}
                </fieldset>}

                {step === 4 && <div className="drill-timing">
                  <fieldset>
                    <legend>Time limit</legend>
                    <div className="drill-time-options">
                      {LENGTH_PRESETS.map(preset => (
                        <StudyRadioRow key={preset} name="drill-duration" checked={lengthPreset === preset}
                          title={preset === 'custom' ? 'Custom' : preset + ' min'} onChange={() => {
                            setLengthPreset(preset);
                            if (preset !== 'custom') setDrillMinutes(preset);
                          }} />
                      ))}
                    </div>
                    {lengthPreset === 'custom' && <label className="drill-custom">Custom minutes
                      <input type="number" min={1} max={90} value={customMinutes || ''} onChange={event => setCustomMinutes(Number(event.target.value))} />
                    </label>}
                    {!validDuration && <p className="drill-field-hint" role="status">Enter 1 to 90 whole minutes.</p>}
                  </fieldset>
                  <fieldset>
                    <legend>Number of questions</legend>
                    <div className="drill-count-controls">
                      <button type="button" className="app-btn-secondary" aria-label="Remove one question" disabled={questionCount <= 1}
                        onClick={() => setQuestionCount(count => Math.max(1, count - 1))}>−</button>
                      <output aria-live="polite">{questionCount}</output>
                      <button type="button" className="app-btn-secondary" aria-label="Add one question" disabled={questionCount >= 50}
                        onClick={() => setQuestionCount(count => Math.min(50, count + 1))}>+</button>
                    </div>
                  </fieldset>
                </div>}

                {step === 5 && <div className="drill-confirm">
                  <Clock3 size={23} aria-hidden="true" />
                  <strong>{resultCount} {resultCount === 1 ? 'question' : 'questions'} in {minutes} {minutes === 1 ? 'minute' : 'minutes'}</strong>
                  <p>The countdown begins when the drill opens.</p>
                  {availableCount === 0 && <p role="status">No unattempted questions match. Go back to broaden your choices.</p>}
                  {availableCount > 0 && availableCount < questionCount && <p role="status">Only {availableCount} matching questions are available.</p>}
                  {statusMessage && <p className="study-notice" role="status">{statusMessage}</p>}
                </div>}
              </motion.div>
            </AnimatePresence>
            <div className="drill-actions">
              {step > 1 && <button type="button" className="app-btn-secondary" disabled={isStarting} onClick={goBack}><ArrowLeft size={16} aria-hidden="true" />Back</button>}
              {step === 5
                ? <button type="button" className="app-btn-primary" disabled={isStarting || availableCount === 0} onClick={handleConfirmStart}>
                    {isStarting ? 'Starting...' : 'Start Drill'}<ArrowRight size={16} aria-hidden="true" />
                  </button>
                : <button type="button" className="app-btn-primary" disabled={step2Blocked || (step === 4 && !validDuration)} onClick={goNext}>Continue<ArrowRight size={16} aria-hidden="true" /></button>}
            </div>
          </div>
          <aside className="drill-live" aria-labelledby="drill-live-title">
            <h2 id="drill-live-title"><ListChecks size={21} aria-hidden="true" />Your drill</h2>
            <dl>{summaryFields.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
            <p className="drill-availability"><strong>{availableCount.toLocaleString()}</strong> matching unattempted {availableCount === 1 ? 'question' : 'questions'}</p>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default DrillsPage;
