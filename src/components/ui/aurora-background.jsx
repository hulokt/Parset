import { cn } from "../../lib/utils";
import React from "react";

/**
 * Studenti redesign: the original AuroraBackground component painted a loud
 * animated multi-blue gradient behind the homepage hero. The editorial
 * brief calls for a flat cream surface with no chromatic glow.
 *
 * We keep the component name and the API (className, children) intact so
 * every existing call-site keeps compiling, but the implementation is now
 * a plain container.
 */
export const AuroraBackground = ({
  className,
  children,
  // eslint-disable-next-line no-unused-vars
  showRadialGradient = true,
  ...props
}) => {
  return (
    <main>
      <div
        className={cn(
          "relative flex h-[100vh] flex-col items-center justify-center text-slate-950",
          className
        )}
        style={{ background: "var(--cream)", ...(props.style || {}) }}
        {...props}
      >
        {children}
      </div>
    </main>
  );
};
