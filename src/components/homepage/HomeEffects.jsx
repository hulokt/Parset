import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import StarBorder from "./vendor/StarBorder";

export const Grainient = lazy(() => import("./vendor/Grainient"));
export const Orb = lazy(() => import("./vendor/Orb"));

let canRender;
export function supportsGraphics() {
  if (canRender === undefined) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false });
    canRender = Boolean(context);
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return canRender;
}

export function useVisualStage({ desktop = false } = {}) {
  const ref = useRef(null);
  const [active, setActive] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const query = window.matchMedia(`${desktop ? "(min-width: 760px) and " : ""}(prefers-reduced-motion: no-preference)`);
    let near = false;
    const update = () => setActive(near && query.matches && supportsGraphics());
    const observer = new IntersectionObserver(([entry]) => {
      near = entry.isIntersecting;
      update();
    }, { rootMargin: "120px 0px" });
    observer.observe(node);
    query.addEventListener("change", update);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", update);
    };
  }, [desktop]);
  return [ref, active];
}

class EffectBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function Effect({ children, fallback = null }) {
  return <EffectBoundary fallback={fallback}><Suspense fallback={fallback}>{children}</Suspense></EffectBoundary>;
}

export function HomeReveal({ children, className = "", effect = "fade" }) {
  const ref = useRef(null);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setEntered(true);
    }, { threshold: 0.14 });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={`v8-scroll-reveal ${className}`} data-entered={entered} data-effect={effect}>{children}</div>
  );
}

function followActionPointer(event, horizontalRange, verticalRange) {
  if (event.pointerType !== "mouse") return null;
  const button = event.currentTarget;
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - left) / width));
  const y = Math.min(1, Math.max(0, (event.clientY - top) / height));
  button.style.setProperty("--cta-x", (x - 0.5) * horizontalRange + "px");
  button.style.setProperty("--cta-y", (y - 0.5) * verticalRange + "px");
  return { x, y };
}

function resetActionPosition(event) {
  const style = event.currentTarget.style;
  style.removeProperty("--cta-x");
  style.removeProperty("--cta-y");
}

export function PrimaryAction({ children, onClick }) {
  return (
    <StarBorder className="v3-action v3-action-hero" onClick={onClick}
      onPointerMove={(event) => followActionPointer(event, 6, 4)}
      onPointerLeave={resetActionPosition} onPointerCancel={resetActionPosition}
      radius={10} thickness={1.5} duration={4.2} trailLength={0.2}
      color="#86a8ff" trailColor="#6684da" glow={0.28} hover="brighten" stars={1}
      theme="light" backgroundColor="#f8faff" textColor="#202d48" borderColor="#c7d5ed">
      <span className="ti-hero-action-content">
        <ArrowUpRight className="ti-hero-action-arrow ti-hero-action-arrow-leading" aria-hidden="true" />
        <span className="ti-hero-action-label">{children}</span>
        <ArrowUpRight className="ti-hero-action-arrow ti-hero-action-arrow-trailing" aria-hidden="true" />
      </span>
    </StarBorder>
  );
}

export function DirectionArrow() {
  return <span className="v4-arrow" aria-hidden="true">
    <ArrowUpRight className="v4-arrow-out" />
    <ArrowUpRight className="v4-arrow-in" />
  </span>;
}

export function NeutralAction({ children, onClick, variant }) {
  const magnetic = variant === "nav";

  function follow(event) {
    const position = followActionPointer(event, 9, 6);
    if (!position) return;
    const style = event.currentTarget.style;
    style.setProperty("--cta-light-x", position.x * 100 + "%");
    style.setProperty("--cta-light-y", position.y * 100 + "%");
  }

  return (
    <button type="button" className={`v4-action v4-action-${variant}`} onClick={onClick}
      onPointerMove={magnetic ? follow : undefined} onPointerLeave={magnetic ? resetActionPosition : undefined}
      onPointerCancel={magnetic ? resetActionPosition : undefined}>
      {magnetic ? <span className="v6-cta-surface">{children}<DirectionArrow /></span> : <>{children}<DirectionArrow /></>}
    </button>
  );
}

