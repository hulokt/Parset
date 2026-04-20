import { useState } from "react";
import { Plus } from "lucide-react";

const faqs = [
  {
    question: "How does SAT wrong answer logging work?",
    answer:
      "Log every wrong answer in seconds — section, domain, the answer you picked, and the correct one. Thinklytics groups them by topic so weak areas surface on their own instead of being buried in your notes."
  },
  {
    question: "What kind of analytics do you provide?",
    answer:
      "Accuracy by section and domain, score trends over time, time-per-question, difficulty mix, and personalized recommendations driven by the patterns in your wrong log."
  },
  {
    question: "Can I track multiple practice tests?",
    answer:
      "Yes — log unlimited tests and quizzes. Compare any two sittings side by side, watch your domain accuracy move week over week, and export the whole history as CSV or PDF whenever you want."
  },
  {
    question: "How accurate are the study recommendations?",
    answer:
      "Recommendations are derived from your own data: the topics where your accuracy is lowest, the question types that consistently steal time, and the gains you've made recently. The more you log, the sharper they get."
  },
  {
    question: "Is my data secure and private?",
    answer:
      "All study data is encrypted at rest and in transit. We never sell or share study patterns with third parties. You can export or permanently delete everything in one click from your account page."
  },
  {
    question: "Can I use this for other standardized tests?",
    answer:
      "Right now Thinklytics is tuned specifically for the digital SAT. ACT, PSAT, and graduate-level test support is on the roadmap — current users get access at no extra cost when they ship."
  }
];

const QASection = () => {
  const [openIndex, setOpenIndex] = useState(0);

  const toggleItem = (index) => {
    setOpenIndex((prev) => (prev === index ? -1 : index));
  };

  return (
    <section id="faq" className="relative px-6 py-28 sm:py-32" style={{ background: "var(--cream)" }}>
      {/* Decorative editorial markers */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px"
        style={{ background: "var(--line)" }}
      />

      <div className="mx-auto max-w-5xl">
        {/* Section header — eyebrow + Fraunces headline (matches the rest of the page) */}
        <header className="mb-16 grid grid-cols-1 gap-10 md:grid-cols-[1fr_2fr] md:items-end">
          <div>
            <span className="eyebrow" style={{ color: "var(--muted)" }}>
              Questions, answered
            </span>
            <h2
              className="mt-3 font-light leading-[1.05]"
              style={{
                fontFamily: "var(--font-display, 'Fraunces', serif)",
                color: "var(--ink)",
                fontSize: "clamp(2.4rem, 4vw, 3.5rem)",
                letterSpacing: "-0.01em"
              }}
            >
              Frequently <em style={{ fontStyle: "italic", color: "var(--accent)" }}>asked</em>.
            </h2>
          </div>
          <p
            className="text-base leading-relaxed md:text-[1.0625rem]"
            style={{ color: "var(--muted)", maxWidth: "44ch" }}
          >
            Everything you need to know about how Thinklytics turns each
            wrong answer into a measurable, repeatable improvement in your
            score. Still curious? Reach out anytime.
          </p>
        </header>

        {/* Accordion — ledger style: 1px rule between rows, no surface fill,
            ink chevron that rotates, accent-tinted hover. */}
        <div
          className="border-y"
          style={{ borderColor: "var(--line)" }}
        >
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            return (
              <div
                key={faq.question}
                className={`group transition-colors duration-200 ${index !== 0 ? "border-t" : ""}`}
                style={{ borderColor: "var(--line)" }}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(index)}
                  aria-expanded={isOpen}
                  aria-controls={`faq-panel-${index}`}
                  className="flex w-full items-center justify-between gap-6 px-2 py-7 text-left transition-colors duration-200 sm:px-4"
                  style={{ background: "transparent" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = "var(--paper)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = "transparent";
                  }}
                >
                  <div className="flex items-baseline gap-5">
                    <span
                      className="text-[0.7rem] font-medium tabular-nums"
                      style={{
                        color: "var(--muted-soft)",
                        letterSpacing: "0.18em"
                      }}
                    >
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3
                      className="text-[1.05rem] sm:text-[1.15rem]"
                      style={{
                        fontFamily: "var(--font-display, 'Fraunces', serif)",
                        fontWeight: 400,
                        color: "var(--ink)",
                        letterSpacing: "-0.005em",
                        lineHeight: 1.35
                      }}
                    >
                      {faq.question}
                    </h3>
                  </div>

                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 flex-shrink-0 items-center justify-center border transition-transform duration-300"
                    style={{
                      borderColor: "var(--line)",
                      color: "var(--ink)",
                      background: "var(--cream)",
                      transform: isOpen ? "rotate(45deg)" : "rotate(0deg)"
                    }}
                  >
                    <Plus className="h-4 w-4" strokeWidth={1.5} />
                  </span>
                </button>

                <div
                  id={`faq-panel-${index}`}
                  role="region"
                  className="grid overflow-hidden transition-[grid-template-rows,opacity] duration-500 ease-out"
                  style={{
                    gridTemplateRows: isOpen ? "1fr" : "0fr",
                    opacity: isOpen ? 1 : 0
                  }}
                >
                  <div className="min-h-0 overflow-hidden">
                    <div
                      className="ml-[3.4rem] max-w-[58ch] pb-7 pr-6 text-[0.95rem] leading-relaxed sm:text-base"
                      style={{ color: "var(--muted)" }}
                    >
                      {faq.answer}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Soft footnote — gives the section breathing room without an
            "atmosphere" gradient. */}
        <p
          className="mt-10 text-sm"
          style={{ color: "var(--muted-soft)" }}
        >
          Have a question we didn't cover?{" "}
          <a
            href="mailto:support@thinklytics.com"
            className="underline-offset-4 hover:underline"
            style={{ color: "var(--ink)" }}
          >
            Email us
          </a>{" "}
          and we'll get back within a day.
        </p>
      </div>
    </section>
  );
};

export default QASection;
