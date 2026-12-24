import { getSavedResumeQuizId } from "./quizResumeStorage";
import { isInformationPath } from "../publicSite/metadata";
import { keepEarlyClicks, layOutTheRest, prerendered, whenQuiet } from "./quiet";
import { keepLight, watchTheme } from "./theme";

const { pathname, search, hash } = window.location;
const home = /^\/(?:home\/?)?$/.test(pathname);
const authRedirect = new URLSearchParams(search).has("code") || new URLSearchParams(hash.slice(1)).has("access_token");

const showHome = home && !authRedirect && !getSavedResumeQuizId();
if (showHome) keepLight();
watchTheme();

// A finished page is already readable and its links work, so React waits until the first screen has been drawn.
const ready = prerendered ? whenQuiet().then(layOutTheRest) : Promise.resolve();
if (prerendered) keepEarlyClicks();

if ("leaving" in document.documentElement.dataset) {
  // This address belongs to the app, and the page is already on its way there. Starting here too would use a sign-in code twice.
} else if (showHome) {
  ready.then(() => import("./homepageEntry.jsx"));
} else if (isInformationPath(pathname)) {
  ready.then(() => import("./publicEntry.jsx"));
} else {
  import("./appEntry.jsx");
}

// Finished files keep their names for good, so a returning visitor can reuse them (public/sw.js).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
