// Runs at build time only (scripts/prerender.mjs): turns a public address into the HTML a visitor first receives.
// It has no account, storage or network access, so nothing personal can end up in a page.
import React from "react";
import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import LandingPage from "./LandingPage";
import PublicSite from "./PublicSite";

export function render(pathname) {
  const page = pathname === "/" ? <LandingPage /> : <StaticRouter location={pathname}><PublicSite /></StaticRouter>;
  return new Promise((resolve, reject) => {
    const chunks = [];
    const sink = new Writable({ write(chunk, _, next) { chunks.push(chunk); next(); }, final(next) { next(); resolve(Buffer.concat(chunks).toString("utf8")); } });
    // Everything is written in reading order, with no pieces moved into place by a script later.
    const { pipe } = renderToPipeableStream(page, { progressiveChunkSize: Infinity, onAllReady: () => pipe(sink), onShellError: reject, onError: reject });
  });
}
