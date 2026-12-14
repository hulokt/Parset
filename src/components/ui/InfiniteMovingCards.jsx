import { cn } from "../../lib/utils";
import React, { useEffect, useState, useRef } from "react";

export const InfiniteMovingCards = ({
  items,
  direction = "left",
  speed = "fast",
  pauseOnHover = true,
  className,
}) => {
  const containerRef = useRef(null);
  const scrollerRef = useRef(null);

  useEffect(() => {
    addAnimation();
  }, []);

  const [start, setStart] = useState(false);

  function addAnimation() {
    if (containerRef.current && scrollerRef.current) {
      const scrollerContent = Array.from(scrollerRef.current.children);

      scrollerContent.forEach((item) => {
        const duplicatedItem = item.cloneNode(true);
        if (scrollerRef.current) {
          scrollerRef.current.appendChild(duplicatedItem);
        }
      });

      getDirection();
      getSpeed();
      setStart(true);
    }
  }

  const getDirection = () => {
    if (containerRef.current) {
      if (direction === "left") {
        containerRef.current.style.setProperty(
          "--animation-direction",
          "forwards"
        );
      } else {
        containerRef.current.style.setProperty(
          "--animation-direction",
          "reverse"
        );
      }
    }
  };

  const getSpeed = () => {
    if (containerRef.current) {
      if (speed === "fast") {
        containerRef.current.style.setProperty("--animation-duration", "60s");
      } else if (speed === "normal") {
        containerRef.current.style.setProperty("--animation-duration", "120s");
      } else {
        containerRef.current.style.setProperty("--animation-duration", "180s");
      }
    }
  };

  return (
    <div
      ref={containerRef}
      className={cn("scroller relative z-20 mx-auto w-full", className)}
    >
      <ul
        ref={scrollerRef}
        className={cn(
          "flex w-max min-w-full shrink-0 flex-nowrap",
          start && "animate-scroll",
          pauseOnHover && "hover:[animation-play-state:paused]"
        )}
        style={{ gap: 24, paddingBlock: 8 }}
      >
        {items.map((item, idx) => {
          const isString = typeof item === "string";
          const isTestimonial = typeof item === "object" && item.quote;
          const key = isString ? idx : item.name || idx;

          if (isString) {
            return (
              <li
                className="relative flex-shrink-0"
                style={{ padding: "12px 24px" }}
                key={key}
              >
                <span
                  className="uppercase"
                  style={{
                    fontSize: 12,
                    letterSpacing: "0.18em",
                    color: "var(--muted-soft)",
                    fontWeight: 500
                  }}
                >
                  {item}
                </span>
              </li>
            );
          }

          if (isTestimonial) {
            return (
              <li
                key={key}
                className="relative flex-shrink-0"
                style={{
                  width: "clamp(300px, 34vw, 440px)",
                  background: "var(--paper)",
                  border: "1px solid var(--line)",
                  padding: "clamp(22px, 2.2vw, 32px)",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 24
                }}
              >
                <blockquote
                  style={{ display: "flex", flexDirection: "column", gap: 18, margin: 0 }}
                >
                  {/* Editorial rating row — accent dot + serif numeral */}
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        display: "inline-block",
                        height: 6,
                        width: 6,
                        borderRadius: 999,
                        background: "var(--accent)"
                      }}
                    />
                    <span
                      style={{
                        fontFamily: "var(--font-display, 'Fraunces', serif)",
                        fontWeight: 400,
                        fontSize: 16,
                        color: "var(--ink)",
                        letterSpacing: "-0.01em"
                      }}
                    >
                      {item.stars.toFixed(1)}
                    </span>
                    <span
                      aria-hidden="true"
                      style={{
                        flex: 1,
                        height: 1,
                        background: "var(--line)"
                      }}
                    />
                  </div>

                  <p
                    style={{
                      fontFamily: "var(--font-display, 'Fraunces', serif)",
                      fontWeight: 300,
                      fontSize: "clamp(16px, 1.2vw, 19px)",
                      lineHeight: 1.55,
                      color: "var(--ink)",
                      letterSpacing: "-0.005em",
                      margin: 0
                    }}
                  >
                    <span style={{ color: "var(--accent)", marginRight: 4 }}>“</span>
                    {item.quote}
                    <span style={{ color: "var(--accent)", marginLeft: 2 }}>”</span>
                  </p>
                </blockquote>

                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    aria-hidden="true"
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 999,
                      background: "var(--ink)",
                      color: "var(--paper)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 13,
                      fontWeight: 500,
                      letterSpacing: "0.06em"
                    }}
                  >
                    {item.avatar}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", lineHeight: 1.3 }}>
                    <span
                      style={{
                        fontSize: 14.5,
                        color: "var(--ink)",
                        fontWeight: 500
                      }}
                    >
                      {item.name}
                    </span>
                    <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
                      {item.title}
                    </span>
                  </div>
                </div>
              </li>
            );
          }

          return null;
        })}
      </ul>
    </div>
  );
}; 