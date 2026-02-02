import React, { useEffect, useRef, useState } from "react";
import {
  Target,
  BarChart,
  ArrowRight,
} from "lucide-react";
import { ContainerTextFlip } from "./ui/container-text-flip";

import { InfiniteMovingCards } from "./ui/InfiniteMovingCards";
import { AuroraBackground } from "./ui/aurora-background";
import { TextGenerateEffect } from "./ui/text-generate-effect";
import { ContainerScroll } from "./ui/container-scroll-animation";
import { TracingBeam } from "./ui/tracing-beam";
import MagicBento from "./ui/MagicBento";
import Footer from "./Footer";
import QASection from "./QASection";
import CallToAction from "./CallToAction";
import Navbar from "./Navbar";

// Scroll Animation Hook
const useScrollAnimation = (options = {}) => {
  const { threshold = 0.1, triggerOnce = true } = options;
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (triggerOnce) observer.disconnect();
        }
      },
      { threshold }
    );

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [threshold, triggerOnce]);

  return [ref, isVisible];
};

// Animated Section Wrapper
const AnimatedSection = ({ children, className = "", delay = 0, direction = "up" }) => {
  const [ref, isVisible] = useScrollAnimation({ threshold: 0.1 });
  
  const directions = {
    up: "translate-y-16",
    down: "-translate-y-16",
    left: "translate-x-16",
    right: "-translate-x-16",
    scale: "scale-95"
  };

  return (
    <div
      ref={ref}
      className={`transition-all duration-1000 ease-out ${className} ${
        isVisible 
          ? "opacity-100 translate-y-0 translate-x-0 scale-100" 
          : `opacity-0 ${directions[direction]}`
      }`}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
};


const Homepage = ({ onGetStarted, onLogin }) => {
  useEffect(() => {
    // Force light mode on homepage - save the previous state
    const wasDark = document.documentElement.classList.contains("dark");
    
    // Always remove dark mode on homepage
    document.documentElement.classList.remove("dark");
    
    // Create a MutationObserver to prevent dark mode from being re-applied
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
          if (document.documentElement.classList.contains('dark')) {
            document.documentElement.classList.remove('dark');
          }
        }
      });
    });
    
    // Start observing the document element for class changes
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class']
    });
    
    // Cleanup: restore dark mode if it was enabled before, and disconnect observer
    return () => {
      observer.disconnect();
      if (wasDark) {
        document.documentElement.classList.add("dark");
      }
    };
  }, []);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-white text-slate-900 transition-colors duration-300">
      {/* Navigation */}
      <Navbar onGetStarted={onGetStarted} onLogin={onLogin} />

      {/* Hero Section - Modern 2026 Aesthetic */}
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <AuroraBackground className="w-full overflow-hidden pt-40 pb-20 h-auto min-h-[90vh] items-stretch justify-start bg-white relative rounded-[40px] sm:rounded-[50px]">
          <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-white via-white/80 to-transparent pointer-events-none rounded-t-[40px] sm:rounded-t-[50px] z-20" style={{ height: '25%' }}></div>
          <div className="absolute inset-0 bg-gradient-to-b from-blue-100/60 via-transparent to-blue-100/60 pointer-events-none rounded-[40px] sm:rounded-[50px]"></div>
          <div className="absolute inset-0 bg-gradient-to-r from-blue-100/50 via-transparent to-indigo-100/50 pointer-events-none rounded-[40px] sm:rounded-[50px]"></div>
          <div className="relative z-10 mx-auto w-full max-w-6xl px-6 sm:px-8 lg:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="space-y-8">
              <div className="space-y-4">
                <h1>
                  <TextGenerateEffect 
                    words="Transform Your SAT Scores With Data"
                    className="text-4xl sm:text-5xl lg:text-6xl font-semibold leading-tight text-slate-900"
                    duration={1.2}
                    filter={true}
                  />
                </h1>
                <p className="text-lg text-slate-600">
                  The intelligent platform that turns your mistakes into mastery. Track, analyze, and conquer the SAT with
                  AI-powered insights.
                </p>
              </div>

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white/80 p-3 shadow-[0_20px_60px_-40px_rgba(15,23,42,0.35)] backdrop-blur sm:flex-row sm:items-center">
                  <input
                    type="text"
                    placeholder="Search topics, mistakes, or quizzes..."
                    className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400"
                  />
                  <button
                    onClick={onGetStarted}
                    className="group inline-flex items-center justify-center gap-2 rounded-full bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_18px_40px_-28px_rgba(15,23,42,0.6)] transition hover:bg-slate-800"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 motion-safe:animate-[arrow-bob_1.4s_ease-in-out_infinite]" />
                  </button>
                  <button
                    onClick={onLogin}
                    className="inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-300"
                  >
                    Sign In
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-6 pt-2">
                <div className="flex -space-x-3">
                  {["S", "M", "J", "A"].map((initial, i) => (
                    <div
                      key={initial}
                      className="h-11 w-11 rounded-full border-2 border-white bg-gradient-to-br from-slate-900 via-slate-700 to-slate-500 text-white shadow-lg flex items-center justify-center text-xs font-bold"
                      style={{ transform: `translateX(${i * 2}px)` }}
                    >
                      {initial}
                    </div>
                  ))}
                  <div className="h-11 w-11 rounded-full border-2 border-white bg-white text-slate-600 shadow-lg flex items-center justify-center text-xs font-bold">
                    +99
                  </div>
                </div>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(5)].map((_, i) => (
                      <span key={i}>★</span>
                    ))}
                  </div>
                  <span className="text-sm text-slate-600">Loved by students nationwide</span>
                </div>
              </div>

            </div>

            <div className="relative">
              <div className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-[0_30px_80px_-50px_rgba(15,23,42,0.4)] backdrop-blur">
                <div className="overflow-hidden rounded-2xl bg-slate-50">
                  <img
                    src="/anlyEx.png"
                    alt="Thinklytics Analytics Dashboard"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {[
                    { title: "Smart Analytics", value: "Real-time insights" },
                    { title: "AI Insights", value: "Personalized focus" },
                    { title: "Practice Quizzes", value: "Targeted drills" },
                  ].map((card) => (
                    <div key={card.title} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-600 shadow-sm">
                      <div className="font-semibold text-slate-900">{card.title}</div>
                      <div className="text-[11px]">{card.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        </AuroraBackground>
      </div>

      {/* Trusted by Universities Section */}
      <section className="relative z-10 py-4 bg-white">
        <div className="mx-auto max-w-2xl px-6">
          <p className="text-center text-[8px] font-medium uppercase tracking-[0.12em] text-slate-400 mb-1">
            Trusted by students at top universities
          </p>
          <div className="mt-4 relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_20%,black_80%,transparent)]">
            <div
              className="flex w-max items-center gap-8 pr-8 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400 animate-scroll"
              style={{ "--animation-duration": "60s", "--animation-direction": "forwards" }}
            >
              {marqueeLogos.map((logo, index) => (
                <span key={`${logo}-${index}`} className="whitespace-nowrap">
                  {logo}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>




      {/* Unified Background Container - From Social Proof to End */}
      <div className="relative overflow-x-hidden overflow-y-visible">
        {/* Background Effects - Applied to entire lower section */}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-white"></div>
        </div>

        {/* Features Section - Modern Dashboard Showcase */}
        <section id="features" className="relative z-10 py-20 overflow-visible">
          <div className="mx-auto max-w-[1200px] px-6 overflow-visible">
            <div className="flex flex-col overflow-visible">
              <ContainerScroll
                titleComponent={
                  <>
                    <h2 className="text-4xl font-semibold text-slate-900 sm:text-5xl">
                      <TextGenerateEffect 
                        words="Everything You Need to Excel"
                        className="text-4xl sm:text-5xl font-semibold text-slate-900"
                        duration={0.5}
                        filter={true}
                        triggerOnScroll={true}
                      />
                    </h2>
                    <p className="mt-4 text-lg text-slate-600">
                      Comprehensive tools designed to transform your study approach and maximize your SAT potential.
                    </p>
                  </>
                }
              >
                <img
                  src="/anlyEx.png"
                  alt="Thinklytics Analytics Dashboard"
                  className="mx-auto rounded-2xl w-full h-full object-contain"
                  draggable={false}
                />
              </ContainerScroll>
            </div>

            <div id="about" className="relative mt-10">
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(#e2e8f0_1px,transparent_1px)] [background-size:18px_18px]"></div>
                <div className="absolute left-24 top-1/2 h-40 w-40 -translate-y-1/2 rounded-full bg-indigo-200/35 blur-[70px]"></div>
              </div>
              <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.32em] text-slate-400">About</p>
                  <h3 className="mt-3 text-2xl font-semibold leading-tight text-slate-900 sm:text-3xl">
                    <span className="block">
                      <TextGenerateEffect 
                        words="What You Can"
                        className="text-2xl sm:text-3xl font-semibold leading-tight text-slate-900"
                        duration={0.5}
                        filter={true}
                        triggerOnScroll={true}
                      />
                    </span>
                    <span className="block">
                      <TextGenerateEffect 
                        words="Do on Thinklytics"
                        className="text-2xl sm:text-3xl font-semibold leading-tight text-slate-900"
                        duration={1}
                        filter={true}
                        triggerOnScroll={true}
                      />
                    </span>
                  </h3>
                </div>
                <div className="flex flex-col items-end text-right">
                  <p className="text-sm text-slate-600 max-w-[380px]">
                    Connect your question bank, wrong-log insights, and analytics into one focused SAT workflow. Build quizzes,
                    review explanations, and track real progress with a clean dashboard that keeps your study plan on track.
                  </p>
                  <button
                    onClick={onGetStarted}
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-white shadow-[0_10px_20px_-12px_rgba(15,23,42,0.6)] transition hover:bg-slate-800"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-10">
              <MagicBento 
                textAutoHide={true}
                enableStars={true}
                enableSpotlight={true}
                enableBorderGlow={true}
                enableTilt={true}
                enableMagnetism={true}
                clickEffect={true}
                spotlightRadius={400}
                particleCount={10}
                glowColor="59, 130, 246"
                disableAnimations={false}
              />
            </div>
          </div>
        </section>

      {/* How It Works - 5 Steps */}
      <section id="how-it-works" className="relative z-10 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">Process</p>
            <h2 className="mt-4 text-4xl font-semibold text-slate-900 sm:text-5xl">
              <TextGenerateEffect 
                words="How It Works"
                className="text-4xl sm:text-5xl font-semibold text-slate-900"
                duration={1}
                filter={true}
                triggerOnScroll={true}
              />
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              A simple five-step flow that turns SAT mistakes into measurable progress
            </p>
          </div>

          <TracingBeam className="px-6">
            <div className="max-w-3xl mx-auto antialiased pt-6 relative">
              {[
                {
                  badge: "Step 01",
                  title: "Browse the Question Bank",
                  description: (
                    <>
                      <p>
                        Start inside the Question Bank and narrow the full SAT catalog with precise filters for section, domain,
                        question type, and difficulty. The interface supports rapid search so you can quickly locate questions,
                        passages, or explanations without scrolling through pages of content. You can refine your selection as
                        your goal changes, switching from a broad domain scan to a targeted set of skills in seconds. The catalog
                        preview shows key metadata up front, which makes it easy to compare similar questions before you commit
                        to practice. This step is about finding the right material at the right moment, so each session begins
                        with the exact scope you want to master. With focused filtering and instant search, you avoid wasting
                        time and keep your study plan intentional from the very first click.
                      </p>
                    </>
                  ),
                },
                {
                  badge: "Step 02",
                  title: "Log Mistakes and Import",
                  description: (
                    <>
                      <p>
                        Capture missed questions in the Wrong Log, either one at a time or through bulk CSV imports when you
                        already have a set of results. The logger supports structured data like section, domain, question type,
                        difficulty, and explanations, so your mistakes remain organized and searchable. Import mode lets you
                        review progress as questions are added, while drafts can be saved for later completion. When it is time
                        to review or share, you can export your log to PDF or CSV and keep a clean record of everything you have
                        missed. This step builds the personalized dataset that powers your review workflow and ensures every
                        mistake is captured in a consistent, searchable format that you can return to again and again.
                      </p>
                    </>
                  ),
                },
                {
                  badge: "Step 03",
                  title: "Run Timed Practice Quizzes",
                  description: (
                    <>
                      <p>
                        Launch quizzes that match your goals, whether you need a focused drill or a longer timed session. The
                        quiz experience includes timers, elimination mode to remove answers, and the ability to flag questions
                        you want to revisit. You can pause, resume, and save progress without losing your place, which keeps the
                        flow realistic while still being flexible for study schedules. After finishing, you can review answers,
                        open explanations, and see which choices you selected. This creates a clear feedback loop: attempt the
                        problem, evaluate your reasoning, and correct the misunderstanding. Each session reinforces pacing and
                        accuracy while producing clean data that feeds directly into analytics and the Wrong Log for future
                        practice.
                      </p>
                    </>
                  ),
                },
                {
                  badge: "Step 04",
                  title: "Analyze Performance Trends",
                  description: (
                    <>
                      <p>
                        Open the analytics dashboard to see how your results break down by section, domain, difficulty, and
                        question type. The charts highlight where you are strong, where accuracy drops, and which topics are
                        costing the most points. You can adjust time ranges to compare recent practice with older sessions, and
                        the dashboard shows totals like questions answered, quizzes completed, average score, and study time.
                        Struggling domains and types are surfaced so you know what to target next. This step turns raw practice
                        into insights you can act on, giving you a clear view of improvement trends and helping you set the next
                        best goal for your study plan.
                      </p>
                    </>
                  ),
                },
                {
                  badge: "Step 05",
                  title: "Plan Sessions on Your Calendar",
                  description: (
                    <>
                      <p>
                        Use the built in calendar to plan sessions, track upcoming practice, and attach daily notes for what
                        you studied or need to revisit. Your schedule becomes visible at a glance, making it easier to build a
                        consistent rhythm across weeks. Notes are saved by date, so you can reflect on what worked, what did not,
                        and what to focus on next. This final step ties together the rest of the workflow by turning analytics
                        and quiz outcomes into a concrete plan. With a simple view of your past and upcoming sessions, you stay
                        accountable, organized, and focused on steady improvement.
                      </p>
                    </>
                  ),
                },
              ].map((item, index) => (
                <div key={`content-${index}`} className="mb-14">
                  <h3 className="bg-slate-900 text-white rounded-full text-sm w-fit px-4 py-1.5 mb-5">
                    {item.badge}
                  </h3>
                  <p className="text-2xl font-semibold text-slate-900 mb-4 sm:text-3xl">
                    {item.title}
                  </p>
                  <div className="text-base text-slate-600 leading-relaxed sm:text-lg">
                    {item.description}
                  </div>
                </div>
              ))}
            </div>
          </TracingBeam>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="relative z-10 py-24">
        <div className="mx-auto max-w-6xl px-6">
          <AnimatedSection className="text-center mb-12">
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">Testimonials</p>
            <h2 className="mt-4 text-4xl font-semibold text-slate-900 sm:text-5xl">
              <TextGenerateEffect 
                words="Loved by Students Nationwide"
                className="text-4xl sm:text-5xl font-semibold text-slate-900"
                duration={1}
                filter={true}
                triggerOnScroll={true}
              />
            </h2>
            <p className="mt-4 text-lg text-slate-600">
              See how Thinklytics is transforming SAT prep for students just like you.
            </p>
          </AnimatedSection>
          <AnimatedSection delay={150}>
            <div className="rounded-3xl border border-slate-200 bg-white/90 p-6 shadow-sm">
              <div className="relative flex h-[420px] flex-col items-center justify-center overflow-hidden rounded-2xl bg-slate-50">
                <InfiniteMovingCards items={testimonials} direction="right" speed="slow" />
              </div>
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* FAQ Accordion */}
      <div id="faq" className="relative z-10">
        <QASection />
      </div>

      {/* Call to Action */}
      <div id="contact" className="relative z-10">
        <CallToAction />
      </div>

      {/* Footer */}
        <div className="relative z-10">
      <Footer />
        </div>
      </div>
    </div>
  );
};

// --- Data ---

// Custom Feature Icons - Meaningful and Premium
const SmartLogIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    {/* Layered cards representing question collection */}
    <rect x="5" y="6" width="12" height="15" rx="2" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.05"/>
    <rect x="3" y="4" width="12" height="15" rx="2" stroke="currentColor" strokeWidth="1.5" fill="currentColor" fillOpacity="0.1"/>
    {/* Front card with content */}
    <rect x="7" y="8" width="12" height="15" rx="2" stroke="currentColor" strokeWidth="1.5"/>
    {/* Checkmark on front */}
    <path d="M10 15l2 2 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    {/* Smart indicator */}
    <circle cx="18" cy="6" r="3" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M18 5v2M17 6h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const InsightBrainIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <path d="M12 4.5c-3.5 0-6.5 2.5-6.5 6.5 0 2.5 1.5 4.5 3.5 5.5v2a1 1 0 001 1h4a1 1 0 001-1v-2c2-1 3.5-3 3.5-5.5 0-4-3-6.5-6.5-6.5z" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M10 20.5v1M14 20.5v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M12 4.5V3M6 8l-1.5-1M18 8l1.5-1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
    <path d="M9.5 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM14.5 10a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" fill="currentColor" fillOpacity="0.3"/>
    <path d="M10 13c0 1 .9 2 2 2s2-1 2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const CustomQuizIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M14 14h7v7h-7z" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" strokeLinejoin="round"/>
    <circle cx="6.5" cy="6.5" r="1.5" fill="currentColor" opacity="0.5"/>
    <path d="M16 6.5l1.5 1.5 2-2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.5"/>
    <path d="M5 17.5h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
    <path d="M17.5 17.5l-3-3M17.5 14.5l-3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
  </svg>
);

const ProgressChartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <path d="M3 20h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M4 20l4-6 4 2 4-8 4 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="8" cy="14" r="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1"/>
    <circle cx="12" cy="16" r="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1"/>
    <circle cx="16" cy="8" r="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1"/>
    <circle cx="20" cy="12" r="2" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1"/>
    <path d="M16 4l1.5 1.5M19.5 4L18 5.5M17.75 2v2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.5"/>
  </svg>
);

const SmartFilterIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <path d="M3 6h18M3 6l6 6v6l2 2v-8l6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="18" cy="14" r="4" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M18 12v4M16 14h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <circle cx="7" cy="6" r="1" fill="currentColor" opacity="0.5"/>
    <circle cx="12" cy="6" r="1" fill="currentColor" opacity="0.5"/>
    <circle cx="17" cy="6" r="1" fill="currentColor" opacity="0.5"/>
  </svg>
);

const GoalTargetIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5"/>
    <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.5" opacity="0.5"/>
    <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M20 4l-5 5M20 4h-4M20 4v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const features = [
  {
    title: "Smart Question Logging",
    description: "Instantly capture and categorize every question you get wrong with our intelligent tagging system.",
    icon: <SmartLogIcon />,
  },
  {
    title: "AI-Powered Analytics",
    description: "Get deep insights into your performance patterns with advanced analytics and personalized recommendations.",
    icon: <InsightBrainIcon />,
  },
  {
    title: "Personalized Practice",
    description: "Generate custom quizzes from your error log to target your specific weaknesses and improve faster.",
    icon: <CustomQuizIcon />,
  },
  {
    title: "Progress Tracking",
    description: "Visualize your improvement with detailed charts and track your journey to your target score.",
    icon: <ProgressChartIcon />,
  },
  {
    title: "Smart Filtering",
    description: "Filter by section, topic, difficulty, and more to focus your study sessions on what matters most.",
    icon: <SmartFilterIcon />,
  },
  {
    title: "Goal Setting",
    description: "Set realistic targets and track your progress with intelligent goal recommendations based on your data.",
    icon: <GoalTargetIcon />,
  },
];

const logos = [
  "Harvard",
  "Stanford", 
  "MIT",
  "Princeton",
  "Columbia",
  "Yale",
];

const marqueeLogos = [...logos, ...logos, ...logos, ...logos];

const testimonials = [
  {
    quote:
      "This tool was a game-changer for my SAT prep. I was able to pinpoint exactly where I was going wrong, track my progress over time, and my score jumped 150 points in just three months of focused practice.",
    name: "Sarah L.",
    title: "High School Student, California",
    avatar: "SL",
    stars: 5,
  },
  {
    quote:
      "Being able to generate quizzes from my own mistakes is brilliant. It's the most efficient way to study I've ever found, and the analytics help me see exactly which topics need more work before test day.",
    name: "Michael C.",
    title: "SAT Prep Tutor",
    avatar: "MC",
    stars: 5,
  },
  {
    quote:
      "I used to dread reviewing my practice tests because it felt overwhelming. Thinklytics made it simple and even a bit fun. I finally broke 1500 after using it consistently for two months.",
    name: "Jessica P.",
    title: "High School Student, New York",
    avatar: "JP",
    stars: 5,
  },
  {
    quote:
      "The analytics are fantastic and really helped me understand my performance. I could see my weak areas in the Reading section clearly and focused my efforts there. Highly recommend this platform.",
    name: "David H.",
    title: "High School Student, Texas",
    avatar: "DH",
    stars: 4,
  },
  {
    quote:
      "As a parent, I love that my son has a structured way to learn from his errors instead of just taking test after test. The calendar feature helps him stay organized and build good study habits.",
    name: "Emily R.",
    title: "Parent, Florida",
    avatar: "ER",
    stars: 5,
  },
];

export default Homepage; 
