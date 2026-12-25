/* Every number the study engine uses. These are engineering defaults, not validated learning constants.
   Raise ENGINE_VERSION when a change would give a different plan for the same evidence. */
export const ENGINE_VERSION = 3;

export const CONFIG = {
  evidence: {
    halfLifeDays: 45,            // practice from 45 days ago counts half as much
    prior: 1,                    // one imagined right and one imagined wrong answer
    correct: { Easy: .6, Medium: 1, Hard: 1.3 },
    incorrect: { Easy: 1.3, Medium: 1, Hard: .7 },
    known: 4,                    // recent first attempts before a skill gets any label
    solid: 10,                   // ... before we call the evidence solid
    weakBelow: .6, strongFrom: .78,
    recentDays: 60,
    domainKnown: 2,              // first attempts before a domain counts as looked at
  },
  report: { halfLifeDays: 180, undated: .6, influence: .8, sectionOnly: .5, lowBand: 3, highBand: 6 },
  review: { intervals: [2, 6, 14, 30], perTask: 8, fillTo: 5 },
  plan: {
    maxDays: 560,                // the plan runs to the test, however far away it is
    openDays: 56,                // without a test date it covers eight weeks and keeps rolling
    refillDays: 36,              // after this long, a finished question can be planned again
    usedUpPenalty: .5,           // skills with new questions left come first
    testEvery: [14, 14], testMax: 7, testGap: 6, firstTest: 24, // full practice tests, counted back from the test
    phases: { practice: .3, practiceMax: 28, foundation: .6, openFoundation: 28 },
    rollingReview: 3,
    strongMix: { targeted: .2, breadth: .5, review: .3 },
    phaseMix: { foundation: { targeted: .5, breadth: .3, review: .2 }, strengthen: { targeted: .4, breadth: .35, review: .25 }, practice: { targeted: .3, breadth: .4, review: .3 } },
    finalMix: { targeted: .3, breadth: .2, review: .5 },
    finalDays: 3,
    lightMinutes: 15,
    sessionMinutes: 25,          // about how long one sitting is; a longer day gets more of them
    leftover: 10,                // unused minutes on a day worth telling the student about
    maxTasks: 2400,              // under the 2,500 one save accepts; a very long plan is topped up later
    sectionShift: .12,           // how far a weaker section can pull time away from an even split
    focusShare: .75,             // the share a section gets when the student asks for more of it
    domainCap: .45,              // most of a section's time one domain can take
    skillPerWeek: 2,
    skillPerBusyWeek: 4,         // only when a very full week has nothing else left to put in it
    poolMargin: 6,               // questions kept spare, since mixed and review sets also draw from a skill
    repeatPenalty: .3,
    checkpointEvery: 7, checkpointFrom: 40, checkpointMin: 10,
    questions: { min: 3, max: 15, checkpoint: 22, breadth: 10 },
    diagnosticPer: 2, diagnosticProbe: 3, diagnosticSkip: 12,
    reviewSeconds: 30,           // reading the explanation after each question
    checkSeconds: 20,            // the same, for the starting check
    pace: { 'Reading & Writing': 71, Math: 95 },
    paceRange: [.6, 1.6], paceSample: 20,
  },
  repeatAfterDays: 30,
};
