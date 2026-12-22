import React, { lazy, Suspense, useState } from "react";
import { ArrowUpRight } from "../components/ui/icons";
import { Link, useLocation } from "react-router-dom";
import { routes } from "../app/routes";
import { PageHeader, PublicLayout, ActionLink, Breadcrumbs, ArticleLayout, Accordion } from "./PublicLayout";
import { informationPages, normalizePublicPath, tutorialInfo, tutorialPath } from "./metadata";
import { workflows, tutorials, helpTopics } from "./studyContent";
const PublicPolicies = lazy(() => import("./PublicPolicies"));

const officialPractice = "https://satsuite.collegeboard.org/practice";
const tutorialGroups = [...new Set(Object.values(tutorials).map(({ topic }) => topic))];
const matchSearch = (text, query) => query.toLowerCase().trim().split(/\s+/).every((word) => text.toLowerCase().includes(word));

function Features() {
  const sections = workflows.map(([id, title]) => [id, title]);
  return <>
    <PageHeader title="SAT practice tools" description="Choose what to practice, review the questions you missed, and use the results to plan your next session.">
      <ActionLink to={routes.signup}>Start practicing</ActionLink><ActionLink to={routes.tutorials} secondary>Browse tutorials</ActionLink>
    </PageHeader>
    <div className="ps-workflow">
      <nav className="ps-contents" aria-label="Study workflow"><strong>Study workflow</strong>
        <ol>{sections.map(([id, title]) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}</ol>
      </nav>
      <div className="ps-lined ps-copy">
        {workflows.map(([id, title, detail, slug], index) => <section id={id} key={id}>
          <span className="ps-step-number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          <h2>{title}</h2><p>{detail}</p><Link to={tutorialPath(slug)}>{tutorialInfo[slug][0]}</Link>
        </section>)}
      </div>
    </div>
  </>;
}

function Practice() {
  return <>
    <PageHeader title="SAT practice quizzes" description="Build a quiz from the questions you want to work on. Set a timer if it helps, then go back through your answers.">
      <ActionLink to={routes.selector}>Open Question Bank</ActionLink>
      <ActionLink to={tutorialPath("build-a-quiz")} secondary>How to build a quiz</ActionLink>
    </PageHeader>
    <div className="ps-split ps-section">
      <section className="ps-copy ps-lined" aria-label="Practice options">
        <div><h2>Custom quizzes</h2><p>Choose questions by Math or Reading &amp; Writing, then narrow the set by skill or difficulty.</p></div>
        <div><h2>Timed practice</h2><p>Use a stopwatch or set a countdown for the quiz you build. Test mode keeps the review for after submission.</p></div>
        <div><h2>Review after you finish</h2><p>Open Quiz History to revisit your answers and the explanations available for the questions you attempted.</p></div>
      </section>
      <aside className="ps-context"><h2>Official full-length practice</h2>
        <p>Parset offers custom quizzes. College Board provides official full-length digital SAT practice through its own resources.</p>
        <a href={officialPractice}>Find official SAT practice <span aria-hidden="true">↗</span></a>
      </aside>
    </div>
  </>;
}

function StudyPlans() {
  return <>
    <PageHeader title="SAT study planning" description="Put practice on your calendar and write down what you want to revisit.">
      <ActionLink to={routes.calendar}>Open Calendar</ActionLink>
      <ActionLink to={tutorialPath("schedule-practice")} secondary>Schedule a quiz</ActionLink>
    </PageHeader>
    <div className="ps-split ps-section">
      <section className="ps-copy ps-lined" aria-label="Planning a study week">
        <div><h2>Choose a focus</h2><p>Look at a completed quiz and pick a skill to practice again.</p></div>
        <div><h2>Schedule a quiz</h2><p>Select questions in the Question Bank and use Schedule Quiz. The session appears on the chosen date in Calendar.</p></div>
        <div><h2>Make a note for next time</h2><p>Use daily notes to capture the questions or skills you want to return to.</p></div>
      </section>
      <figure className="ps-context ps-figure">
        <figcaption>Example study week</figcaption>
        <table><thead><tr><th scope="col">Day</th><th scope="col">Activity</th></tr></thead>
          <tbody><tr><th scope="row">Monday</th><td>Practice linear equations.</td></tr>
            <tr><th scope="row">Wednesday</th><td>Review the questions you missed.</td></tr>
            <tr><th scope="row">Saturday</th><td>Try a new set and compare the results.</td></tr></tbody>
        </table>
      </figure>
    </div>
  </>;
}

function Pricing() {
  return <>
    <PageHeader title="Pricing" description="Parset offers a free account for SAT practice, mistake review, and progress tracking." />
    <div className="ps-split ps-section">
      <section className="ps-context ps-copy"><h2>Free account</h2><p className="ps-price"><strong>$0</strong> to get started</p>
        <ul><li>Question Bank and custom quizzes</li><li>Mistake Log and Mistake Review</li><li>Quiz History and Analytics</li><li>Calendar scheduling and study notes</li></ul>
        <div><ActionLink to={routes.signup}>Create a free account</ActionLink></div>
      </section>
      <section><h2>Common questions</h2>
        <Accordion items={[
          ["Do I need an account to practice?", <>You can <a href={routes.home}>try a sample question on the homepage</a>. Create an account to build quizzes and save your progress.</>],
          ["Where can I see how practice works?", <>Browse <Link to={routes.practiceTests}>practice options</Link> or follow the <Link to={tutorialPath("build-a-quiz")}>custom quiz tutorial</Link>.</>],
        ]} />
      </section>
    </div>
  </>;
}

function About() {
  return <>
    <PageHeader title="About Parset" description="Parset brings SAT question practice, mistake review, and progress tracking into one workspace." />
    <div className="ps-split ps-section">
      <div className="ps-copy ps-lined">
        <section><h2>Why it exists</h2><p>After a practice session, it can be hard to remember which questions were difficult and why. Parset gives students a place to revisit those questions and see which skills need more attention.</p></section>
        <section><h2>How students use it</h2><p>Build a quiz from the Question Bank, record mistakes, and use Analytics to compare results across practice sessions. Schedule follow-up practice when you have time for it.</p></section>
      </div>
      <aside className="ps-context"><h2>Try a study workflow</h2><p>See how a question goes from the Question Bank to review after a quiz.</p>
        <Link to={routes.features}>Explore the study tools</Link></aside>
    </div>
  </>;
}

function Blog() {
  return <>
    <PageHeader title="Blog" />
    <section className="ps-context"><h2>No articles published yet</h2>
      <p>For step-by-step help with Parset, browse the tutorials.</p>
      <div className="ps-actions"><ActionLink to={routes.tutorials}>Browse tutorials</ActionLink></div>
    </section>
  </>;
}

function Tutorials({ slug }) {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  if (slug) {
    if (!Object.hasOwn(tutorials, slug)) return <Missing />;
    return <TutorialArticle slug={slug} />;
  }
  const matches = Object.entries(tutorials).filter(([id, guide]) =>
    (!topic || guide.topic === topic) && matchSearch([...tutorialInfo[id], guide.topic, guide.sections.flat(2)].join(" "), query));
  return <>
    <PageHeader title="Parset tutorials" description="Follow step-by-step instructions for practice, review, progress tracking, and study planning." />
    <div className="ps-filter">
      <div className="ps-field"><label htmlFor="tutorial-search">Search tutorials</label>
        <input id="tutorial-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
      <div className="ps-field"><label htmlFor="tutorial-topic">Topic</label>
        <select id="tutorial-topic" value={topic} onChange={(event) => setTopic(event.target.value)}>
          <option value="">All topics</option>{tutorialGroups.map((name) => <option key={name}>{name}</option>)}
        </select></div>
    </div>
    <div className="ps-lined">{matches.map(([id, guide]) => <article className="ps-list-entry" key={id}>
      <div><h3><Link to={tutorialPath(id)}>{tutorialInfo[id][0]}</Link></h3><p>{guide.topic} · {tutorialInfo[id][1]}</p></div>
      <ArrowUpRight size={20} aria-hidden="true" />
    </article>)}</div>
    {!matches.length && <p className="ps-message" role="status">No tutorials match that search.</p>}
  </>;
}

function TutorialArticle({ slug }) {
  const [title, description] = tutorialInfo[slug];
  const { sections, action } = tutorials[slug];
  const contents = sections.map(([heading], index) => [`step-${index + 1}`, heading]);
  return <>
    <Breadcrumbs items={[["Tutorials", routes.tutorials], [title]]} />
    <PageHeader title={title} description={description} compact />
    <ArticleLayout sections={contents}>
      {sections.map(([heading, paragraphs], index) => <section key={heading} id={contents[index][0]}>
        <h2>{heading}</h2>{paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
      </section>)}
      <div className="ps-actions"><ActionLink to={action[1]}>{action[0]}</ActionLink></div>
    </ArticleLayout>
  </>;
}

function Help() {
  const [query, setQuery] = useState("");
  const matches = helpTopics.map(([title, items]) => [title, items.filter(([q, a]) => matchSearch(`${title} ${q} ${a}`, query))])
    .filter(([, items]) => items.length);
  return <>
    <PageHeader title="How can we help?" description="Find answers about your account and study tools." compact />
    <div className="ps-split">
      <div>
        <div className="ps-filter"><div className="ps-field"><label htmlFor="help-search">Search help</label>
          <input id="help-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} /></div></div>
        {matches.map(([title, items]) => <section className="ps-section" key={title}><h2>{title}</h2><Accordion items={items} /></section>)}
        {!matches.length && <p className="ps-message" role="status">No help topics match that search.</p>}
      </div>
      <aside className="ps-context"><h2>Account and support</h2>
        <a href={routes.forgotPassword}>Reset your password</a><Link to={routes.tutorials}>Browse tutorials</Link><Link to={routes.contact}>Contact Parset</Link>
      </aside>
    </div>
  </>;
}

function Contact() {
  return <>
    <PageHeader title="Contact Parset" description="Find help with sign-in and your study tools." compact />
    <div className="ps-split">
      <section className="ps-context"><h2>Support</h2>
        <p>A verified support inbox is pending. In the meantime, browse the help center for common questions.</p>
        <div><ActionLink to={routes.help}>Open the help center</ActionLink></div>
      </section>
      <section className="ps-copy ps-lined">
        <div><h3>Sign-in and passwords</h3><p><a href={routes.forgotPassword}>Request a password reset link</a> or <Link to={routes.help}>check the help center</Link>.</p></div>
        <div><h3>Privacy requests</h3><p>A verified privacy inbox is pending. Review the <Link to={routes.privacyPolicy}>privacy policy</Link> for information about your data and available account controls.</p></div>
      </section>
    </div>
  </>;
}

function Missing() {
  return <PageHeader title="Page not found" description="This address doesn’t match a page on Parset.">
    <a className="ps-button" href={routes.home}>Back to home</a><ActionLink to={routes.help} secondary>Help center</ActionLink>
  </PageHeader>;
}

const utilityPages = {
  [routes.status]: ["Public monitoring is currently unavailable.", "If you’re having trouble with a quiz or your account, check Help for troubleshooting or contact support.", [["Help center", routes.help], ["Contact support", routes.contact]]],
  [routes.dashboard]: ["Find the right page for your next study task.", "Use your Parset account to open the tools below.", [["Question Bank", routes.selector], ["Quiz History", routes.history], ["Analytics", routes.analytics], ["Calendar", routes.calendar]]],
  [routes.mobile]: ["Practice in your mobile browser.", "Sign in on your phone to open Parset and continue your study sessions.", [["Sign in", routes.login], ["Practice options", routes.practiceTests]]],
  [routes.gdpr]: ["For questions or requests about your data, consult the Privacy policy.", "The policy lists the privacy contact and describes how to submit a request.", [["Read the privacy policy", routes.privacyPolicy], ["Contact Parset", routes.contact]]],
  [routes.careers]: ["There are no job openings listed here.", "", [["About Parset", routes.about]]],
  [routes.press]: ["Parset provides tools for SAT practice, mistake review, and progress tracking.", "", [["About Parset", routes.about], ["Contact Parset", routes.contact]]],
  [routes.community]: ["Explore the available study resources.", "", [["Tutorials", routes.tutorials], ["Help center", routes.help]]],
  [routes.apiDocs]: ["Public API documentation is currently unavailable.", "", [["Help center", routes.help], ["Contact Parset", routes.contact]]],
};

const specialPages = {
  [routes.features]: Features, [routes.practiceTests]: Practice, [routes.studyPlans]: StudyPlans,
  [routes.pricing]: Pricing, [routes.about]: About, [routes.blog]: Blog, [routes.help]: Help, [routes.contact]: Contact,
};

function UtilityPage({ pathname }) {
  const [summary, description, links] = utilityPages[pathname];
  return <><PageHeader title={informationPages[pathname].heading} description={summary} compact />
    {description && <div className="ps-copy"><p>{description}</p></div>}
    <div className="ps-actions">{links.map(([label, href], index) => <ActionLink key={href} to={href} secondary={index !== 0}>{label}</ActionLink>)}</div>
  </>;
}

export default function PublicContent() {
  const pathname = normalizePublicPath(useLocation().pathname);
  const Component = specialPages[pathname];
  let content;
  if (Component) content = <Component />;
  else if (Object.hasOwn(utilityPages, pathname)) content = <UtilityPage pathname={pathname} />;
  else if (pathname === routes.tutorials || pathname.startsWith(`${routes.tutorials}/`)) {
    content = <Tutorials slug={pathname.slice(routes.tutorials.length + 1)} />;
  } else if ([routes.privacyPolicy, routes.terms, routes.cookies].includes(pathname)) {
    content = <Suspense fallback={<PageHeader title={informationPages[pathname].heading} compact />}>
      <PublicPolicies pathname={pathname} />
    </Suspense>;
  } else if (pathname.startsWith("/coming-soon/")) {
    content = <PageHeader title="Coming soon" description="This page is not available yet. Explore the study tools already available.">
      <ActionLink to={routes.features}>Explore features</ActionLink>
    </PageHeader>;
  } else content = <Missing />;
  return <PublicLayout>{content}</PublicLayout>;
}
