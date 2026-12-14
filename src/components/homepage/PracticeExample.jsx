import React, { useRef, useState } from "react";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { HomeReveal } from "./HomeEffects";

const example = {
  subject: "The campus library recently",
  verb: "extended",
  openingEnd: "its opening hours,",
  ending: "students more time to study.",
  prompt: "Which choice completes the text so that it conforms to the conventions of Standard English?",
  choices: { A: "giving", B: "gives", C: "gave", D: "give" },
  answer: "A",
  reasoning: "“Giving” starts a participial phrase that describes the result of extending the library’s hours.",
};
const opening = `${example.subject} ${example.verb} ${example.openingEnd}`;

export default function PracticeExample() {
  const [selected, setSelected] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const firstChoice = useRef(null);
  const correct = selected === example.answer;

  function checkAnswer(event) {
    event.preventDefault();
    if (selected && !submitted) setSubmitted(true);
  }

  function reset() {
    setSelected(null);
    setSubmitted(false);
    requestAnimationFrame(() => firstChoice.current?.focus());
  }

  return (
    <section className="v6-practice v7-practice v4-light" aria-labelledby="practice-title">
      <div className="ti-wrap">
        <HomeReveal className="v7-practice-header">
          <h2 id="practice-title">Try an SAT-style question</h2>
          <p className="v6-practice-topic">Reading &amp; Writing <span>·</span> Standard English Conventions</p>
        </HomeReveal>
        <HomeReveal className="v6-practice-grid">
          <div className="v6-practice-main">
            <p className="v6-practice-passage">{opening} <span aria-hidden="true">_____</span><span className="v5-sr">blank</span> {example.ending}</p>
            <form onSubmit={checkAnswer}>
              <fieldset disabled={submitted}>
                <legend>{example.prompt}</legend>
                <div className="v6-choices">
                  {Object.entries(example.choices).map(([letter, choice], index) => {
                    const state = submitted && letter === example.answer ? "correct"
                      : submitted && letter === selected ? "incorrect"
                      : letter === selected ? "selected" : "default";
                    return (
                      <label className="v6-choice" key={letter} data-answer-state={state}>
                        <input type="radio" name="sample-answer" value={letter} checked={letter === selected}
                          ref={index === 0 ? firstChoice : undefined} onChange={() => setSelected(letter)} />
                        <span className="v6-choice-letter">{letter}</span>
                        <span>{choice}</span>
                        {state === "correct" && <small><Check size={14} aria-hidden="true" /> {correct ? "Your answer · Correct" : "Correct answer"}</small>}
                        {state === "incorrect" && <small>Your choice</small>}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <div className="v6-practice-actions">
                <button type={submitted ? "button" : "submit"} className={submitted ? "v6-try-again" : "v6-check-answer"}
                  aria-controls="v6-feedback practice-reasoning" disabled={!selected} onClick={submitted ? reset : undefined}>
                  {submitted ? <>Try again <RotateCcw size={17} aria-hidden="true" /></> : <>Check answer <ArrowRight size={17} aria-hidden="true" /></>}
                </button>
                <p className="v9-practice-result" id="v6-feedback" role="status" aria-atomic="true" data-correct={correct}>
                  {submitted && (correct ? "Correct. A, giving." : "Incorrect. The correct answer is A, giving.")}
                </p>
              </div>
            </form>
          </div>
          <aside className="ti-sentence-analysis" aria-labelledby="practice-analysis-title" data-checked={submitted}>
            <h3 id="practice-analysis-title">Read the sentence in parts</h3>
            <dl className="ti-sentence-parts">
              <div>
                <dt>Main clause</dt>
                <dd>{example.subject} <em>{example.verb}</em> {example.openingEnd}</dd>
              </div>
              <div>
                <dt>{submitted ? "Participial phrase" : "After the comma"}</dt>
                <dd>
                  {submitted ? <mark key="solution">{example.choices[example.answer]}</mark> : <span className="ti-sentence-blank"><span className="v5-sr">Blank</span></span>}
                  {" "}{example.ending}
                </dd>
              </div>
            </dl>
            <div id="practice-reasoning" className="ti-sentence-reasoning">
              {submitted ? <div key="answer">
                <h4>Answer explanation</h4>
                <p>{example.reasoning}</p>
                {!correct && <p>“{example.choices[selected]}” would introduce a second main verb without a subject or a conjunction.</p>}
              </div> : <p><strong>Extended</strong> is already the main verb. What job do the words after the comma need to do?</p>}
            </div>
          </aside>
        </HomeReveal>
      </div>
    </section>
  );
}
