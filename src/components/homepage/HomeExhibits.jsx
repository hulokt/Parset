import React, { lazy, useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import OptionWheel from "./vendor/OptionWheel";
import { Effect, HomeReveal, useVisualStage } from "./HomeEffects";
import { homepageAssets } from "./homepageAssets";
import PerformanceChart from "./PerformanceChart";
import PerformanceMetrics from "./PerformanceMetrics";

const CrystalizedBall = lazy(() => import("./vendor/CrystalizedBall"));

const particleCount = 64;
const stillParticles = Array.from({ length: particleCount }, (_, index) => {
  const angle = index * Math.PI * (3 - Math.sqrt(5));
  const radius = 144 * Math.sqrt((index + 0.5) / particleCount);
  return [
    230 + Math.cos(angle) * radius,
    230 + Math.sin(angle) * radius,
    0.9 + (index % 7) * 0.23,
    0.34 + (index % 5) * 0.11,
  ];
});

const studyTools = [
  { label: "Practice", image: "practice", detail: "Build custom quizzes from questions filtered by section, skill, and difficulty." },
  { label: "Review", image: "review", detail: "Revisit missed questions or turn a set of mistakes into a new quiz." },
  { label: "Understand", image: "understand", detail: "Compare your answer with the explanation after a quiz." },
  { label: "Analyze", image: "analyze", detail: "Compare accuracy by SAT section, domain, and question type." },
  { label: "Plan", image: "plan", detail: "Schedule practice and keep notes on what you want to revisit." },
];
const wheelItems = studyTools.map(({ label }) => label);

export function FeatureExplorer() {
  const [selected, setSelected] = useState(0);
  const [inView, setInView] = useState(false);
  const [motion, setMotion] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [paused, setPaused] = useState(false);
  const [manual, setManual] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [pressing, setPressing] = useState(false);
  const stage = useRef(null);
  const currentPhoto = homepageAssets.studyLoop[studyTools[selected].image];
  const running = motion && tabVisible && inView && !paused && !manual && !hover && !focus && !pressing;

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const updateMotion = () => setMotion(query.matches);
    const updateVisibility = () => setTabVisible(!document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      setInView(entry.intersectionRatio >= 0.43);
    }, { threshold: [0, 0.43] });
    observer.observe(stage.current);
    updateMotion();
    updateVisibility();
    query.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    const release = () => setPressing(false);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => setSelected((current) => (current + 1) % studyTools.length), 1950);
    return () => window.clearTimeout(timer);
  }, [running, selected]);

  useEffect(() => {
    if (!inView) return;
    for (const distance of [1, -1]) {
      const neighbor = studyTools[(selected + distance + studyTools.length) % studyTools.length];
      const preview = new Image();
      preview.src = homepageAssets.studyLoop[neighbor.image].src;
    }
  }, [inView, selected]);

  function select(index) {
    setSelected(index);
    setManual(true);
  }

  return (
    <section id="study-loop" className="v3-explorer v6-explorer v7-explorer v4-light" aria-labelledby="study-title">
      <HomeReveal className="v3-explorer-intro"><h2 id="study-title">Explore your SAT study tools</h2></HomeReveal>
      <div className="v3-explorer-grid" ref={stage}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHover(true); }}
        onPointerLeave={() => setHover(false)}
        onFocusCapture={(event) => { if (event.target.closest(".option-wheel")) setFocus(true); }}
        onBlurCapture={(event) => { if (!event.currentTarget.querySelector(".option-wheel").contains(event.relatedTarget)) setFocus(false); }}>
        <div className="v3-wheel-case" onPointerDown={() => setPressing(true)}>
          <OptionWheel items={wheelItems} selected={selected} onChange={select} onSelect={select} captureWheel={false} horizontalTouch loop
            fontSize={2.43} spacing={1.43} curve={1.2} tilt={3} blur={0.1} fade={0.1}
            minOpacity={0.79} inset={23} smoothing={125} textColor="#575f70" activeColor="#263d9d" />
        </div>
        <figure className="v3-feature-body">
          <HomeReveal>
            <div className="v3-feature-image" style={{ aspectRatio: homepageAssets.previewFrames.studyTools }}>
              <img key={currentPhoto.src} data-active="true"
                src={currentPhoto.src} alt={currentPhoto.alt} width={currentPhoto.width} height={currentPhoto.height}
                style={{ objectPosition: currentPhoto.position }} loading="lazy" decoding="async" />
            </div>
          </HomeReveal>
          <figcaption className="v5-study-caption">
            <span className="v6-feature-count" aria-hidden="true">{String(selected + 1).padStart(2, "0")} <span>/ {String(studyTools.length).padStart(2, "0")}</span></span>
            <span aria-live={running ? "off" : "polite"}>{studyTools[selected].detail}</span>
            <span className="ti-study-progress">
              <span className="v6-feature-progress" aria-hidden="true">
                {studyTools.map(({ label }, index) => <i key={label} data-active={index === selected}>
                  {index === selected && running && <span />}
                </i>)}
              </span>
              {motion && <button type="button" className="ti-motion-toggle"
                aria-label={paused || manual ? "Resume study tool rotation" : "Pause study tool rotation"}
                onClick={() => { setPaused(!paused && !manual); setManual(false); }}>
                {paused || manual ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
              </button>}
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}

export function PerformanceExhibit() {
  const [ballStage, ball] = useVisualStage({ desktop: true });
  return (
    <section className="v3-performance v6-performance v7-performance v4-light" id="performance" aria-labelledby="performance-title">
      <div className="v3-performance-inner ti-wrap">
        <HomeReveal className="v3-performance-text">
          <h2 id="performance-title">Track your SAT performance</h2>
        </HomeReveal>
        <PerformanceMetrics />
        <HomeReveal className="v4-performance-grid">
          <PerformanceChart />
          <aside className="v4-performance-aside">
            <div className="v3-intelligence" ref={ballStage} aria-hidden="true">
              <svg className="v3-intelligence-still" viewBox="0 0 460 460">
                <circle cx="230" cy="230" r="154" />
                {stillParticles.map(([x, y, radius, opacity], index) => (
                  <circle className="v3-intelligence-point" key={index} cx={x} cy={y} r={radius} opacity={opacity} />
                ))}
              </svg>
              {ball && <Effect>
                <CrystalizedBall preset="ember" color="#f4a16d" size={0.79} particleCount={6600}
                  strands={5} speed={0.47} haze={0.42} glow={0.65} hoverStrength={0.42} />
              </Effect>}
            </div>
            <div className="v7-particle-copy">
              <h3>Performance by skill</h3>
              <p>See accuracy by domain and question type.</p>
            </div>
          </aside>
        </HomeReveal>
      </div>
    </section>
  );
}
