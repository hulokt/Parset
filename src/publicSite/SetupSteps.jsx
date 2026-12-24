import { Check, X } from "../components/ui/publicIcons";

/** Real work, one line each. A step changes only when its own operation has finished. */
export default function SetupSteps({ label, steps }) {
  const now = steps.find((step) => step.state === "now" || step.state === "waiting" || step.state === "error");
  return <>
    <ol className="setup-steps" aria-label={label}>{steps.map((step) => <li key={step.name} data-state={step.state} aria-current={step.state === "now" || step.state === "waiting" ? "step" : undefined}>
      <i aria-hidden="true">{step.state === "done" ? <Check /> : step.state === "error" ? <X /> : null}</i><span>{step.name}{step.note && <small>{step.note}</small>}</span></li>)}</ol>
    <p className="ps-sr" role="status">{now ? `${now.name}${now.state === "error" ? ", not finished" : ""}` : "Ready"}</p>
  </>;
}
