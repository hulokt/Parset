import { describe, it, expect } from 'vitest';
import {
  parseSatQuestionBankPaste,
  parseMultipleSatQuestionBankPastes,
} from '../../lib/parseSatQuestionBankPaste';

const SAMPLE_RW_INFERENCE = `Question ID: 20000f5f
Assessment Test Domain Skill Difficulty
SAT Reading and Writing Information and Ideas Inferences Easy
Question
Arthur Conan Doyle's stories about detective Sherlock Holmes were published between 1887 and 1927. They have inspired countless successful
adaptations, including comic strips, movies, and a television series Sherlock Hound, directed by Hayao Miyazaki, who is celebrated for his
animated movies. Until 2014, these stories were copyrighted. The right to adapt was only available to those who could afford the copyright fee
and gain approval from the strict copyright holders of Doyle's estate. Some journalists predict that the number of Sherlock Holmes adaptations is
likely to increase since the end of copyright means that ______
Which choice most logically completes the text?
Answer
A. Doyle's original stories will become hard to find.
B. people will become more interested in detective stories than they were in the 1800s.
C. producing adaptations will become easier and less expensive.
D. the former copyright holders of Doyle's estate will return fees they collected.
Correct Answer: C
Rationale
Choice C is the best answer.`;

const SAMPLE_RW_SEC = `Question ID: 37e5c794
Assessment Test Domain Skill Difficulty
SAT Reading and Writing Standard English
Conventions
Form, Structure, and
Sense
Hard
Question
Despite being cheap, versatile, and easy to produce, ______ they are made from nonrenewable petroleum, and most do not biodegrade in landfills.
Which choice completes the text so that it conforms to the conventions of Standard English?
Answer
A. there are two problems associated with commercial plastics:
B. two problems are associated with commercial plastics:
C. commercial plastics' two associated problems are that
D. commercial plastics have two associated problems:
Correct Answer: D
Rationale
Choice D is the best answer.`;

const SAMPLE_WHAT_QUESTION = `Question ID: abcdef01
Assessment Test Domain Skill Difficulty
SAT Reading and Writing Information and Ideas Inferences Medium
Question
Some writers argue that climate policy should prioritize adaptation. Others insist mitigation is the only path. Both camps cite evidence from economic models, yet public support shifts when framing emphasizes local impacts rather than abstract costs.
What does the text most strongly suggest about how audiences respond to policy framing?
Answer
A. Economic models decide public opinion.
B. Local framing affects support more than abstract framing.
C. Adaptation always beats mitigation.
D. Writers avoid citing evidence.
Correct Answer: B
Rationale
Choice B is correct.`;

describe('parseSatQuestionBankPaste', () => {
  it('returns null for unrelated text', () => {
    expect(parseSatQuestionBankPaste('hello world')).toBeNull();
    expect(parseSatQuestionBankPaste('Question ID: abc')).toBeNull();
  });

  it('parses RW inference sample including metadata and choices', () => {
    const r = parseSatQuestionBankPaste(SAMPLE_RW_INFERENCE);
    expect(r).not.toBeNull();
    expect(r!.questionBankItemId).toBe('20000f5f');
    expect(r!.section).toBe('Reading & Writing');
    expect(r!.domain).toBe('Information and Ideas');
    expect(r!.questionType).toBe('Inferences');
    expect(r!.difficulty).toBe('Easy');
    expect(r!.correctAnswer).toBe('C');
    expect(r!.passageText).toContain('Arthur Conan Doyle');
    expect(r!.passageText).toContain('______');
    expect(r!.questionText).toContain('Which choice most logically completes');
    expect(r!.answerChoices?.C).toContain('producing adaptations');
    expect(r!.explanation).toContain('Choice C');
  });

  it('splits What…? stems into question field and reflows passage', () => {
    const r = parseSatQuestionBankPaste(SAMPLE_WHAT_QUESTION);
    expect(r).not.toBeNull();
    expect(r!.questionText).toMatch(/^What does the text most strongly suggest/);
    expect(r!.passageText).toContain('Some writers argue');
    expect(r!.passageText).not.toMatch(/^What does/);
    expect(r!.passageText).not.toContain('\n\n\n');
  });

  it('parses wrapped Standard English Conventions metadata', () => {
    const r = parseSatQuestionBankPaste(SAMPLE_RW_SEC);
    expect(r).not.toBeNull();
    expect(r!.questionBankItemId).toBe('37e5c794');
    expect(r!.domain).toBe('Standard English Conventions');
    expect(r!.questionType).toBe('Form, Structure, and Sense');
    expect(r!.difficulty).toBe('Hard');
    expect(r!.correctAnswer).toBe('D');
    expect(r!.answerChoices?.D).toContain('commercial plastics have two');
  });

  it('parses multiple SAT exports pasted back-to-back', () => {
    const combined = `${SAMPLE_RW_INFERENCE}\n\n${SAMPLE_RW_SEC}`;
    const list = parseMultipleSatQuestionBankPastes(combined);
    expect(list.length).toBe(2);
    expect(list[0].questionBankItemId).toBe('20000f5f');
    expect(list[1].questionBankItemId).toBe('37e5c794');
  });

  it('splits bulk paste when Question ID lines are indented (Word/PDF)', () => {
    const secondBody = SAMPLE_RW_SEC.split('\n').slice(1).join('\n');
    const combined = `${SAMPLE_RW_INFERENCE}\n\n \t Question ID: 37e5c794\n${secondBody}`;
    const list = parseMultipleSatQuestionBankPastes(combined);
    expect(list.length).toBe(2);
    expect(list[1].questionBankItemId).toBe('37e5c794');
  });
});
