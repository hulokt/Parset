import React, { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowDown, ArrowRight, Crosshair } from "lucide-react";
import { Link } from "react-router-dom";
import { routes } from "../../app/routes";

gsap.registerPlugin(ScrollTrigger);

const assetRoot = `${import.meta.env.BASE_URL}images/homepage/`;
const chapters = [
  {
    id: "build-practice",
    label: "Practice",
    title: "Start with the skill you want to work on.",
    description: "Filter the SAT question bank by domain, question type, or difficulty. Pick your questions and turn them into a quiz.",
  },
  {
    id: "review-mistakes",
    label: "Review",
    title: "Work out why you missed it.",
    description: "Reopen the question alongside your answer and the correct one. Log what tripped you up so you can return to it in review.",
  },
  {
    id: "track-progress",
    label: "Progress",
    title: "Find the pattern across sessions.",
    description: "Compare accuracy across Math and Reading & Writing domains. Use your quiz history and study calendar to decide when to practice again.",
  },
];

function HeroArt({ imageRef }) {
  return (
    <div className="ti-hero-art" ref={imageRef} aria-hidden="true">
      <picture>
        <source media="(max-width: 720px)" srcSet={`${assetRoot}optical-instrument-small.webp`} />
        <img src={`${assetRoot}optical-instrument.webp`} width="1536" height="1024" alt="" fetchpriority="high" />
      </picture>
    </div>
  );
}

function PracticeFragment() {
  return (
    <figure className="ti-fragment ti-question">
      <figcaption>Sample question <span>Math / Algebra</span></figcaption>
      <div className="ti-equation">3(2x − 4) = 24</div>
      <p>What is the value of <i>x</i>?</p>
      <ol aria-label="Example answer choices">
        <li><span>A</span> 4</li><li><span>B</span> 6</li><li><span>C</span> 8</li><li><span>D</span> 10</li>
      </ol>
    </figure>
  );
}

function ReviewFragment() {
  return (
    <figure className="ti-fragment ti-review-note">
      <figcaption>Example mistake <span>Linear equations</span></figcaption>
      <div className="ti-reason">
        <span className="ti-error"><del>x = 4</del><small>Selected</small></span>
        <span className="ti-correct">x = 6<small>Correct</small></span>
      </div>
      <p>Divide both sides by 3 first. Then add 4 to isolate 2x before dividing by 2.</p>
    </figure>
  );
}

function ProgressFragment() {
  return (
    <figure className="ti-fragment ti-progress">
      <figcaption>Illustrative results <span>Math accuracy by domain</span></figcaption>
      <div className="ti-domain-bar"><span>Algebra</span><i style={{ "--fill": "80%" }} /><strong>80%</strong></div>
      <div className="ti-domain-bar ti-domain-focus"><span>Advanced Math</span><i style={{ "--fill": "55%" }} /><strong>55%</strong></div>
      <div className="ti-domain-bar"><span>Geometry</span><i style={{ "--fill": "70%" }} /><strong>70%</strong></div>
    </figure>
  );
}

const fragments = [PracticeFragment, ReviewFragment, ProgressFragment];

function LensStage({ stageRef, canvasRef, active, ready }) {
  return (
    <figure ref={stageRef} className="ti-lens-stage" data-ready={ready} data-active={active} aria-label="Optical instrument and study workflow">
      <div className="ti-optical-window" aria-hidden="true">
        <img src={`${assetRoot}instrument-study.webp`} alt="" width="1200" height="800" loading="lazy" />
        <canvas ref={canvasRef} />
        <svg className="ti-reticle" viewBox="0 0 640 510" preserveAspectRatio="none">
          <path d="M24 67V24h43m506 0h43v43M24 443v43h43m506 0h43v-43" />
          <path className="ti-reticle-center" d="M24 255H616M320 24V486" />
          <circle cx="320" cy="255" r="125" />
          <circle cx="320" cy="255" r="178" className="ti-reticle-center" />
        </svg>
      </div>
      <figcaption className="ti-lens-caption">
        <span><Crosshair size={16} aria-hidden="true" /> The study loop</span>
        <nav aria-label="Study workflow">
          {chapters.map(({ id, label }, index) => (
            <a key={id} href={`#${id}`} aria-current={index === active ? "location" : undefined}>{label}</a>
          ))}
        </nav>
      </figcaption>
    </figure>
  );
}

export function OpticalStory({ onGetStarted }) {
  const hero = useRef(null);
  const art = useRef(null);
  const story = useRef(null);
  const stage = useRef(null);
  const canvas = useRef(null);
  const [active, setActive] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const viewport = gsap.matchMedia();
    viewport.add("(min-width: 901px) and (prefers-reduced-motion: no-preference)", () => {
      let cancelled = false;
      let instrument;
      let progress = 0;
      const target = stage.current;
      const element = canvas.current;
      const sceneTrigger = ScrollTrigger.create({
        trigger: story.current,
        start: "top top+=64",
        end: "bottom bottom",
        onUpdate: (self) => {
          progress = self.progress;
          instrument?.setProgress(progress);
          target.style.setProperty("--optical-progress", progress);
        },
      });

      const boot = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        boot.disconnect();
        import("./instrumentScene").then(({ mountInstrument }) => {
          if (cancelled) return;
          instrument = mountInstrument(element, target.querySelector(".ti-optical-window"));
          instrument?.setProgress(progress);
          setReady(Boolean(instrument));
        }).catch(() => {
          // Keep the still-life visible if the optional renderer cannot start.
          if (!cancelled) setReady(false);
        });
      }, { rootMargin: "450px" });
      boot.observe(target);

      function handleContextLoss(event) {
        event.preventDefault();
        setReady(false);
      }
      function handleContextRestore() {
        if (instrument) {
          instrument.setProgress(progress);
          setReady(true);
        }
      }
      element.addEventListener("webglcontextlost", handleContextLoss);
      element.addEventListener("webglcontextrestored", handleContextRestore);

      gsap.to(art.current, {
        xPercent: 5,
        yPercent: 20,
        scale: 1.16,
        rotate: 4,
        ease: "none",
        scrollTrigger: { trigger: hero.current, start: "top top", end: "bottom top", scrub: true },
      });

      return () => {
        cancelled = true;
        boot.disconnect();
        sceneTrigger.kill();
        element.removeEventListener("webglcontextlost", handleContextLoss);
        element.removeEventListener("webglcontextrestored", handleContextRestore);
        instrument?.dispose();
        target.style.removeProperty("--optical-progress");
        setReady(false);
      };
    });

    const articles = [...story.current.querySelectorAll(".ti-act")];
    const triggers = articles.map((article, index) => ScrollTrigger.create({
      trigger: article,
      start: "top 62%",
      end: "bottom 62%",
      onToggle: (self) => { if (self.isActive) setActive(index); },
    }));

    return () => {
      viewport.revert();
      triggers.forEach((trigger) => trigger.kill());
    };
  }, []);

  return (
    <>
      <section className="ti-hero" ref={hero} aria-labelledby="ti-title">
        <HeroArt imageRef={art} />
        <div className="ti-hero-content ti-wrap">
          <h1 id="ti-title">Know what to<br /> practice <em>next.</em></h1>
          <p>Build SAT quizzes, revisit the questions you missed, and see which skills need more work.</p>
          <button className="ti-button ti-button-hot" onClick={onGetStarted} type="button">Start practicing <ArrowRight size={19} aria-hidden="true" /></button>
        </div>
        <div className="ti-hero-bottom ti-wrap">
          <a href="#study-loop"><ArrowDown size={17} aria-hidden="true" /> Explore the study loop</a>
          <svg aria-hidden="true" viewBox="0 0 170 14"><path d="M0 7h44l10-5h26l10 10h29l12-5h39" /><circle cx="90" cy="12" r="2" /></svg>
        </div>
      </section>
      <section id="study-loop" className="ti-lab" aria-labelledby="ti-loop-title">
        <header className="ti-lab-intro ti-wrap">
          <svg aria-hidden="true" className="ti-aperture" viewBox="0 0 150 150">
            <circle cx="75" cy="75" r="69" />
            <circle cx="75" cy="75" r="51" />
            <path d="m75 24 24 42-24 42-49-3m98-61L75 66l-1 44 25 11m-50-2 1-45 49-8m-50-35 25 35 50 25" />
            <path d="M75 1v17m0 114v17M1 75h17m114 0h17" />
          </svg>
          <div><h2 id="ti-loop-title">One question<br /> changes the next.</h2>
          <p>A practice session gives you something concrete to review. That review gives your next session a purpose.</p></div>
        </header>
        <div className="ti-optics ti-wrap" ref={story}>
          <LensStage stageRef={stage} canvasRef={canvas} active={active ?? 0} ready={ready} />
          <div className="ti-acts">
            {chapters.map(({ id, title, description }, index) => {
              const Fragment = fragments[index];
              return (
                <article key={id} id={id} className="ti-act">
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <Fragment />
                </article>
              );
            })}
          </div>
        </div>
        <div className="ti-lab-end ti-wrap"><Link to={routes.features}>Explore all features <ArrowRight size={17} aria-hidden="true" /></Link></div>
      </section>
    </>
  );
}

