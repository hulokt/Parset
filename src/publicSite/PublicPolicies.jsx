import React from "react";
import { Link } from "react-router-dom";
import { routes } from "../app/routes";
import { PRIVACY_LAST_UPDATED, PRIVACY_SECTIONS } from "../legal/privacyPolicyContent";
import { TERMS_LAST_UPDATED, TERMS_SECTIONS } from "../legal/termsOfServiceContent";
import { ArticleLayout, PageHeader } from "./PublicLayout";

const cookieSections = [
  ["Sign-in and preferences", <>Parset uses browser storage to keep a sign-in session available and remember preferences such as sound settings and whether you dismissed the cookie notice.</>],
  ["Quiz progress", <>Parset uses session storage to help reopen a quiz after a page reload. Some study information is also saved to your account. See the <Link to={routes.privacyPolicy}>Privacy policy</Link> for information about account data.</>],
  ["Third-party services", <>Google and video providers may apply their own policies when you follow links to their services. The <Link to={routes.privacyPolicy}>Privacy policy</Link> describes how Parset uses third-party services.</>],
  ["Manage browser storage", <>Your browser lets you clear site data or restrict cookies and storage. Clearing site data may sign you out and reset saved preferences.</>],
];

function LegalBlock({ block }) {
  if (block.type === "contact") return <p><Link to={routes.contact}>{block.text}</Link></p>;
  if (block.type === "h4") return <h3>{block.text}</h3>;
  if (block.type === "ul" || block.type === "ol") {
    const List = block.type;
    return <List>{block.items?.map((item, index) => <li key={index}>{item}</li>)}</List>;
  }
  return <p>{block.text}</p>;
}

export default function PublicPolicies({ pathname }) {
  if (pathname === routes.cookies) {
    const contents = cookieSections.map(([heading], index) => [`storage-${index + 1}`, heading]);
    return <>
      <PageHeader title="Cookies and browser storage" description="How the current website uses storage on your device." compact />
      <ArticleLayout sections={contents}>{cookieSections.map(([heading, copy], index) =>
        <section id={contents[index][0]} key={heading}><h2>{heading}</h2><p>{copy}</p></section>)}</ArticleLayout>
    </>;
  }
  const isPrivacy = pathname === routes.privacyPolicy;
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;
  const contents = sections.map(({ title }, index) => [`section-${index + 1}`, title]);
  return <>
    <PageHeader title={isPrivacy ? "Privacy policy" : "Terms of service"}
      description={`Last updated ${isPrivacy ? PRIVACY_LAST_UPDATED : TERMS_LAST_UPDATED}`} compact />
    <p className="ps-message ps-policy-notice">
      Our support and privacy inboxes are pending verification. Keep personal and account information private until a verified address is listed on <Link to={routes.contact}>Contact</Link>.
    </p>
    <ArticleLayout sections={contents}>
      {sections.map(({ title, blocks }, index) => <section key={title} id={contents[index][0]}>
        <h2>{title}</h2>{blocks.map((block, i) => <LegalBlock block={block} key={i} />)}
      </section>)}
      <p>See also the <Link to={isPrivacy ? routes.terms : routes.privacyPolicy}>{isPrivacy ? "Terms of service" : "Privacy policy"}</Link>.</p>
    </ArticleLayout>
  </>;
}
