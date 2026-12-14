import { getSavedResumeQuizId } from "./quizResumeStorage";
import { isInformationPath } from "../publicSite/metadata";

const { pathname, search, hash } = window.location;
const home = /^\/(?:home\/?)?$/.test(pathname);
const authRedirect = new URLSearchParams(search).has("code") || new URLSearchParams(hash.slice(1)).has("access_token");

if (home && !authRedirect && !getSavedResumeQuizId()) {
  import("./homepageEntry.jsx");
} else if (isInformationPath(pathname)) {
  import("./publicEntry.jsx");
} else {
  import("./appEntry.jsx");
}
