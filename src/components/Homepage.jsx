import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";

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
import CustomCursor from "./ui/CustomCursor";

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
      {/* Section-aware custom cursor */}
      <CustomCursor />

      {/* Navigation */}
      <Navbar onGetStarted={onGetStarted} onLogin={onLogin} />

      {/* Hero Section */}
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <AuroraBackground className="w-full overflow-hidden pt-36 pb-24 h-auto min-h-[92vh] items-stretch justify-start bg-white relative rounded-[40px] sm:rounded-[50px]">
          <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-white via-white/70 to-transparent pointer-events-none rounded-t-[40px] sm:rounded-t-[50px] z-10" style={{ height: '22%' }}></div>

          <div className="relative z-20 mx-auto w-full max-w-7xl px-6 sm:px-8 lg:px-12 mt-10">
            <div className="grid items-center gap-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">

              {/* Left Column */}
              <div className="space-y-9">

                
                {/* Headline with word-reveal animation */}
                <div className="space-y-8">
                  <h1 className="text-[2.6rem] sm:text-5xl lg:text-[3.6rem] xl:text-[4rem] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900">
                    <TextGenerateEffect
                      words="Raise Your SAT Score"
                      className="text-[2.6rem] sm:text-5xl lg:text-[3.6rem] xl:text-[4rem] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900"
                      duration={0.8}
                      filter={true}
                    />
                    <span className="block mt-1">
                      <TextGenerateEffect
                        words="With Smarter Practice"
                        className="text-[2.6rem] sm:text-5xl lg:text-[3.6rem] xl:text-[4rem] font-bold leading-[1.1] tracking-[-0.025em] text-slate-900"
                        duration={0.8}
                        filter={true}
                      />
                    </span>
                  </h1>
                  <p className="text-base sm:text-lg text-slate-500 leading-relaxed max-w-[480px] pt-1">
                    Thinklytics pinpoints exactly where you lose points, what to fix next, and how to improve faster — with data-driven SAT analytics.
                  </p>
                </div>

                {/* CTAs */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  <button
                    onClick={onGetStarted}
                    className="group inline-flex items-center justify-center gap-2.5 rounded-xl bg-slate-900 px-6 py-3.5 text-[15px] font-semibold text-white shadow-[0_4px_16px_rgba(15,23,42,0.18)] transition-all duration-200 hover:bg-slate-800 hover:shadow-[0_8px_24px_rgba(15,23,42,0.22)] active:scale-[0.98]"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                  <button
                    onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-6 py-3.5 text-[15px] font-semibold text-slate-700 shadow-sm transition-all duration-200 hover:border-slate-300 hover:bg-white"
                  >
                    See How It Works
                  </button>
                </div>

                {/* Trust proof */}
                <div className="pt-2 border-t border-slate-100">
                  <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
                    <div>
                      <div className="text-[1.6rem] font-bold text-slate-900 leading-none">1,000+</div>
                      <div className="text-sm text-slate-500 mt-1">Active students</div>
                    </div>
                    <div>
                      <div className="text-[1.6rem] font-bold text-slate-900 leading-none">15K+</div>
                      <div className="text-sm text-slate-500 mt-1">Questions logged</div>
                    </div>
                    <div>
                      <div className="text-[1.6rem] font-bold text-slate-900 leading-none">+150 pts</div>
                      <div className="text-sm text-slate-500 mt-1">Avg. score increase</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5 mt-5">
                    <div className="flex items-center gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <svg key={i} className="w-4 h-4 fill-amber-400" viewBox="0 0 20 20">
                          <path d="M10 15l-5.878 3.09 1.123-6.545L.489 6.91l6.572-.955L10 0l2.939 5.955 6.572.955-4.756 4.635 1.123 6.545z"/>
                        </svg>
                      ))}
                    </div>
                    <span className="text-sm text-slate-500 font-medium">4.9 · Loved by students</span>
                  </div>
                </div>
              </div>

              {/* Right Column — Product Mockup */}
              <div className="relative">
                {/* Soft ambient glow, not loud */}
                <div className="absolute inset-0 translate-y-8 scale-90 bg-blue-100/60 rounded-3xl blur-2xl pointer-events-none"></div>

                {/* Main card */}
                <div className="relative rounded-3xl border border-slate-200/80 bg-white p-3 shadow-[0_2px_4px_rgba(15,23,42,0.04),0_12px_40px_rgba(15,23,42,0.1)]">
                  <div className="overflow-hidden rounded-2xl ring-1 ring-slate-900/5 bg-slate-50">
                    <img
                      src="/anlyEx.png"
                      alt="Thinklytics Analytics Dashboard"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>

                {/* Floating card — Focus Areas (left) */}
                <div className="absolute -left-7 top-[22%] w-[178px] rounded-2xl border border-slate-100 bg-white p-3.5 shadow-[0_4px_24px_rgba(15,23,42,0.12)]">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-semibold text-slate-500">Focus Areas</span>
                    <span className="text-[10px] font-medium text-orange-500 bg-orange-50 rounded-full px-2 py-0.5">2 weak</span>
                  </div>
                  <div className="space-y-2.5">
                    {[
                      { label: "Geometry", pct: 52, color: "bg-orange-400" },
                      { label: "Grammar", pct: 68, color: "bg-blue-500" },
                      { label: "Algebra", pct: 81, color: "bg-emerald-500" },
                    ].map(({ label, pct, color }) => (
                      <div key={label}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[12px] text-slate-700 font-medium">{label}</span>
                          <span className="text-[11px] text-slate-400 font-medium">{pct}%</span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Floating card — Score (right) */}
                <div className="absolute -right-7 bottom-[18%] w-[164px] rounded-2xl border border-slate-100 bg-white p-3.5 shadow-[0_4px_24px_rgba(15,23,42,0.12)]">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[11px] font-semibold text-slate-500">SAT Score</span>
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-600 bg-emerald-50 rounded-full px-2 py-0.5">
                      <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                      </svg>
                      +90
                    </span>
                  </div>
                  <div className="text-[2rem] font-bold text-slate-900 leading-none mt-2">1,450</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">from 1,360 last month</div>
                  {/* Sparkline */}
                  <div className="mt-3 flex items-end gap-[3px] h-8">
                    {[38, 50, 44, 58, 62, 75, 88, 100].map((h, i) => (
                      <div
                        key={i}
                        className="flex-1 rounded-sm bg-slate-900"
                        style={{ height: `${h}%`, opacity: 0.12 + i * 0.12 }}
                      ></div>
                    ))}
                  </div>
                </div>
              </div>

            </div>
          </div>
        </AuroraBackground>
      </div>

      {/* Gradient bridge from the hero into the body */}
      <div className="pointer-events-none h-16 bg-gradient-to-b from-white to-[#F9FAFB]" aria-hidden="true" />

      {/* Unified Background Container - From Social Proof to End */}
      <div className="relative overflow-x-hidden overflow-y-visible">

        {/* ── Layered background system ── */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          {/* Base — just off pure white so the gradient orbs read against it */}
          <div className="absolute inset-0 bg-[#F9FAFB]" />

          {/* Large ambient gradient orbs — these create the "modern SaaS" depth */}
          <div className="absolute -top-32 left-[8%]  h-[700px] w-[700px] rounded-full bg-blue-100/40   blur-[140px]" />
          <div className="absolute top-[20%] right-[5%] h-[600px] w-[600px] rounded-full bg-indigo-100/30 blur-[130px]" />
          <div className="absolute top-[48%] left-[2%]  h-[500px] w-[500px] rounded-full bg-violet-100/25 blur-[120px]" />
          <div className="absolute top-[65%] right-[15%] h-[550px] w-[550px] rounded-full bg-blue-100/30   blur-[130px]" />
          <div className="absolute top-[82%] left-[30%]  h-[400px] w-[400px] rounded-full bg-sky-100/30    blur-[110px]" />

          {/* Very subtle dot grid that sits on top of the gradient layer */}
          <div className="absolute inset-0 opacity-[0.35] [background-image:radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:28px_28px]" />
        </div>

        {/* Features Section - Modern Dashboard Showcase */}
        <section id="features" className="relative z-10 py-20 overflow-visible">
          {/* Section atmosphere — blue top-right focal glow */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -top-20 right-0 h-[500px] w-[500px] rounded-full bg-blue-100/35 blur-[120px]" />
            <div className="absolute top-1/2 left-0 h-80 w-80 rounded-full bg-cyan-100/25 blur-[100px]" />
          </div>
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

            <div id="about" className="relative mt-10 mb-8">
              <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-start md:justify-between">

                {/* Left — eyebrow + two-line heading stacked cleanly */}
                <div className="flex-shrink-0 max-w-[340px]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-slate-400 mb-3">
                    Platform features
                  </p>
                  <h3 className="text-[1.65rem] sm:text-[2rem] font-semibold tracking-[-0.025em] leading-[1.18]">
                    <span className="block text-slate-900">One workflow.</span>
                    <span className="block text-slate-500">Every SAT tool.</span>
                  </h3>
                </div>

                {/* Right — description + CTA, aligned to top of heading */}
                <div className="flex flex-col items-start gap-4 md:max-w-[320px]">
                  <p className="text-[13px] leading-[1.7] text-slate-500">
                    Question bank, wrong log, timed quizzes, performance analytics, and calendar planning — all connected. Every feature feeds the next.
                  </p>
                  <button
                    onClick={onGetStarted}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-[13px] font-semibold text-white shadow-[0_2px_8px_rgba(15,23,42,0.14)] transition-all duration-200 hover:bg-slate-800 hover:shadow-[0_6px_18px_rgba(15,23,42,0.2)] active:scale-[0.98]"
                  >
                    Get started free
                    <ArrowRight className="h-3.5 w-3.5" />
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

      {/* Section divider */}
      <div className="pointer-events-none relative z-10 mx-auto max-w-5xl px-6" aria-hidden="true">
        <div className="h-px bg-gradient-to-r from-transparent via-slate-200/70 to-transparent" />
      </div>

      {/* How It Works - 5 Steps */}
      <section id="how-it-works" className="relative z-10 py-24">
        {/* Section atmosphere — subtle line grid + indigo edge glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute inset-0 opacity-[0.06] [background-image:linear-gradient(#6366f1_1px,transparent_1px),linear-gradient(90deg,#6366f1_1px,transparent_1px)] [background-size:38px_38px]" />
          <div className="absolute right-0 top-1/4 h-96 w-96 rounded-full bg-indigo-200/30 blur-[100px]" />
          <div className="absolute left-0  top-3/4 h-64 w-64 rounded-full bg-purple-200/25 blur-[80px]" />
        </div>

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

      {/* Section divider */}
      <div className="pointer-events-none relative z-10 mx-auto max-w-5xl px-6" aria-hidden="true">
        <div className="h-px bg-gradient-to-r from-transparent via-indigo-200/50 to-transparent" />
      </div>

      {/* Testimonials */}
      <section id="testimonials" className="relative z-10 py-24">
        {/* Section atmosphere — warm amber tint + corner glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute inset-0 bg-gradient-to-br from-amber-50/40 via-transparent to-orange-50/20" />
          <div className="absolute left-1/4 top-0    h-80 w-80 rounded-full bg-amber-100/35 blur-[100px]" />
          <div className="absolute right-0 bottom-0 h-64 w-64 rounded-full bg-orange-100/25 blur-[80px]" />
        </div>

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

      {/* Section divider */}
      <div className="pointer-events-none relative z-10 mx-auto max-w-5xl px-6" aria-hidden="true">
        <div className="h-px bg-gradient-to-r from-transparent via-amber-200/50 to-transparent" />
      </div>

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
