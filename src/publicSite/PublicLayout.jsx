import React, { useRef } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ArrowLeft, Menu, X } from "../components/ui/publicIcons";
import { useInBrowser } from "../app/prerendered";
import { routes } from "../app/routes";
import useYear from "../hooks/useYear";
import { brand } from "../branding/brand";
import BrandLogo from "../branding/BrandLogo";
import { isInformationPath } from "./metadata";
import "./publicSite.css";

const links = [
  ["Features", routes.features], ["Practice", routes.practiceTests], ["Study plans", routes.studyPlans],
  ["Pricing", routes.pricing], ["Help", routes.help],
];
const footerGroups = [
  ["Product", [["Features", routes.features], ["Practice tests", routes.practiceTests], ["Study plans", routes.studyPlans], ["Pricing", routes.pricing]]],
  ["Resources", [["Tutorials", routes.tutorials], ["Blog", routes.blog], ["Help center", routes.help], ["Contact", routes.contact]]],
  [brand.name, [["About", routes.about], ["Privacy", routes.privacyPolicy], ["Terms", routes.terms], ["Cookies", routes.cookies], ["Status", routes.status]]],
];

export function ActionLink({ to, secondary = false, children, ...props }) {
  const className = secondary ? "ps-button ps-button--secondary" : "ps-button";
  return isInformationPath(to) ? <Link className={className} to={to} {...props}>{children}</Link>
    : <a className={className} href={to} {...props}>{children}</a>;
}

function Wordmark({ variant }) {
  return <a href={routes.home} className="ps-wordmark" aria-label={brand.homeLabel}><BrandLogo variant={variant} decorative /></a>;
}

function PublicNavbar() {
  const menu = useRef(null);
  const trigger = useRef(null);
  const close = () => menu.current?.close();
  const navigation = (onClick) => links.map(([label, route]) =>
    <NavLink to={route} key={route} onClick={onClick}>{label}</NavLink>);

  return (
    <header className="ps-top">
      <div className="ps-container ps-nav">
        <Wordmark />
        <nav className="ps-desktop-links" aria-label="Primary navigation">{navigation()}</nav>
        <div className="ps-sign-links">
          <a href={routes.login}>Sign in</a>
          <a className="ps-button ps-button--nav" href={routes.signup}>Get started</a>
        </div>
        <button ref={trigger} className="ps-icon-button ps-menu-trigger" type="button" aria-label="Open navigation menu"
          aria-haspopup="dialog" onClick={() => menu.current.showModal()}><Menu size={21} aria-hidden="true" /></button>
      </div>
      <dialog ref={menu} className="ps-menu" aria-labelledby="ps-menu-title" onClose={() => trigger.current?.focus()}>
        <div className="ps-menu-head"><strong id="ps-menu-title"><BrandLogo /></strong>
          <button type="button" className="ps-icon-button" onClick={close} aria-label="Close navigation menu"><X size={20} aria-hidden="true" /></button>
        </div>
        <nav aria-label="Mobile navigation">{navigation(close)}
          <a href={routes.login}>Sign in</a>
          <a className="ps-button" href={routes.signup}>Get started</a>
        </nav>
      </dialog>
    </header>
  );
}

function PublicFooter() {
  const year = useYear();
  return <footer className="ps-container ps-footer">
    <div className="ps-footer-panel">
      <div><Wordmark variant="white" /><p>SAT practice, review, and progress tracking.</p></div>
      <nav aria-label="Footer links">
        {footerGroups.map(([title, group]) => <div key={title}><h2>{title}</h2>
          <ul>{group.map(([label, route]) => <li key={route}><Link to={route}>{label}</Link></li>)}
            {title === "Product" && <li><a href={`${routes.home}#product-gallery`}>Inside Parset</a></li>}
          </ul>
        </div>)}
      </nav>
      <small>© {year} {brand.name}</small>
    </div>
  </footer>;
}

export function PublicLayout({ children }) {
  const { state } = useLocation(), inBrowser = useInBrowser();
  const returnTo = inBrowser && typeof state?.returnTo === "string" && /^\/(?![/\\])/.test(state.returnTo) ? state.returnTo : "";
  return <div className="ps-site">
    <a className="ps-skip" href="#ps-content">Skip to content</a>
    <PublicNavbar />
    <main id="ps-content" className="ps-container ps-main" tabIndex={-1}>
      {returnTo && <Link className="ps-back" to={returnTo}><ArrowLeft size={16} aria-hidden="true" /> Back to your workspace</Link>}
      {children}
    </main>
    <PublicFooter />
  </div>;
}

export function PageHeader({ title, description, children, compact = false }) {
  return <header className={compact ? "ps-page-header ps-page-header--compact" : "ps-page-header"}>
    <h1>{title}</h1>
    {description && <p>{description}</p>}
    {children && <div className="ps-actions">{children}</div>}
  </header>;
}

export function Breadcrumbs({ items }) {
  return <nav className="ps-breadcrumbs" aria-label="Breadcrumb">
    <ol>{items.map(([label, href]) => <li key={label}>{href ? <Link to={href}>{label}</Link> : <span aria-current="page">{label}</span>}</li>)}</ol>
  </nav>;
}

export function ArticleLayout({ sections, children }) {
  return <div className="ps-article-grid">
    {sections?.length > 1 && <nav className="ps-contents" aria-label="On this page">
      <strong>On this page</strong>
      <ol>{sections.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ol>
    </nav>}
    <article className="ps-article">{children}</article>
  </div>;
}

export function Accordion({ items }) {
  return <div className="ps-accordion">{items.map(([question, answer]) => <details key={question}>
    <summary>{question}</summary><div>{answer}</div>
  </details>)}</div>;
}
