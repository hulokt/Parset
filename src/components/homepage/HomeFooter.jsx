import { useRef, useState } from 'react';
import { routes } from '../../app/routes';
import { brand } from '../../branding/brand';
import BrandLogo from '../../branding/BrandLogo';
import useYear from '../../hooks/useYear';
import { FocusText, HomeButton } from './HomeEffects';
import { heroPhoto } from './homepageAssets';
import { AlertTriangle } from '../ui/publicIcons';
import BellToggle from './vendor/BellToggle';

const footerLinks = [
  [["Features", routes.features], ["Practice tests", routes.practiceTests], ["Study plans", routes.studyPlans], ["Pricing", routes.pricing]],
  [["About", routes.about], ["Blog", routes.blog], ["Tutorials", routes.tutorials], ["Help", routes.help], ["Contact", routes.contact]],
  [["Privacy", routes.privacyPolicy], ["Terms", routes.terms], ["Cookies", routes.cookies], ["Status", routes.status]],
];
const cooldownKey = "satlog:newsletter:last_submit_ms";

function Newsletter() {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState("");
  const [done, setDone] = useState(false);
  const field = useRef(null);
  const lastAttempt = useRef(0);

  // The browser's own bubble is off, so the field explains itself.
  function refuse(text) {
    setProblem(text);
    field.current.focus();
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) field.current.parentElement.animate?.([0, -6, 5, -3, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 320, easing: "ease-out" });
  }

  async function subscribe(event) {
    event.preventDefault();
    if (status === "pending" || done) return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email")).trim().toLowerCase();
    if (!email) return refuse("Add your email address first.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return refuse("That email looks incomplete. Try name@example.com.");
    setProblem("");
    let last = lastAttempt.current;
    try {
      last = Number(localStorage.getItem(cooldownKey)) || last;
    } catch {
      // Keep the current page's cooldown when browser storage is unavailable.
    }
    if (Date.now() - last < 30_000) {
      setMessage("Please wait a moment before trying again.");
      return;
    }
    lastAttempt.current = Date.now();
    try {
      localStorage.setItem(cooldownKey, String(lastAttempt.current));
    } catch {
      // The in-memory cooldown still covers this visit.
    }
    setStatus("pending");
    setMessage("");
    try {
      const { supabase } = await import("../../lib/supabaseClient");
      const { error } = await supabase.from("newsletter_subscribers").insert({ email });
      if (error?.code === "23505") {
        setDone(true);
        setMessage("You were already on the list.");
      } else if (error) {
        setMessage("Subscription failed. Please try again.");
      } else {
        setDone(true);
        setMessage("Look out for the next one in your inbox.");
      }
    } catch {
      setMessage("Subscription failed. Please try again.");
    } finally {
      setStatus("idle");
    }
  }

  return <form className="home-news" onSubmit={subscribe} noValidate>
    <label htmlFor="home-email">Get SAT tips and product updates</label>
    <div><input ref={field} id="home-email" name="email" autoComplete="email" type="email" inputMode="email" placeholder="Email address" maxLength={254} aria-invalid={Boolean(problem) || undefined} aria-describedby="home-email-note" onChange={() => { setProblem(""); setMessage(""); setDone(false); }} />
      <BellToggle type="submit" pressed={done} label={done ? "Subscribed" : "Subscribe"} offLabel={status === "pending" ? "Subscribing" : "Subscribe"} onLabel="Subscribed" radius={24} size="md" ringAmplitude={20} color="#131211" background="#ffffff" onColor="#2b1c02" onBackground="#ffc24b" badge={false} /></div>
    <p id="home-email-note" role={problem ? "alert" : "status"} data-problem={Boolean(problem) || undefined}>{problem ? <><AlertTriangle weight="fill" aria-hidden="true" />{problem}</> : message}</p>
  </form>;
}

export default function HomeFooter({ onGetStarted }) {
  const year = useYear();
  return <footer className="home-footer">
    <div className="home-close"><picture><source type="image/avif" srcSet={heroPhoto.avif} sizes={heroPhoto.sizes} /><img src={heroPhoto.src} width={1920} height={1228} alt="" loading="lazy" decoding="async" /></picture>
      <div className="home-wrap"><FocusText text="Ready for your next SAT?" /><HomeButton className="home-btn--light" onGo={onGetStarted}>Start practicing</HomeButton></div></div>
    <div className="home-wrap">
    <div className="home-footer__main"><div><a href={routes.home} aria-label={brand.homeLabel}><BrandLogo variant="white" decorative width={96} /></a><p>SAT practice, review, and progress tracking.</p></div>
      <nav aria-label="Footer">{footerLinks.map(group => <ul key={group[0][0]}>{group.map(([label, path]) => <li key={path}><a href={path}>{label}</a></li>)}</ul>)}</nav><Newsletter /></div>
    <small>&copy; {year} {brand.name}</small></div></footer>;
}
