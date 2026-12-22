import { routes } from "../app/routes.js";
import { brand } from "../branding/brand.js";

const page = (heading, description, indexable = true) => ({
  heading, title: heading.includes(brand.name) ? heading : `${heading} | ${brand.name}`, description, indexable,
});

export const tutorialInfo = {
  "build-a-quiz": ["Build a custom quiz", "Find questions in the Question Bank, then set up your first practice quiz."],
  "time-your-practice": ["Set up timed practice", "Choose a quiz mode and a timer, then review the results."],
  "review-mistakes": ["Review missed questions", "Find missed questions and turn them into a focused quiz."],
  "track-progress": ["Understand your practice results", "Use Quiz History and Analytics to decide which skill to revisit."],
  "schedule-practice": ["Schedule a study session", "Schedule a quiz and keep daily notes in the Calendar."],
};

export const informationPages = {
  [routes.features]: page("SAT practice tools", "Use the Question Bank, custom quizzes, mistake review, analytics, and a study calendar to prepare for the SAT."),
  [routes.practiceTests]: page("SAT practice quizzes", "Build a custom SAT quiz, choose a timer, and review your answers when you finish."),
  [routes.studyPlans]: page("SAT study planning", "Schedule custom quizzes, keep daily study notes, and use results to decide what to practice next."),
  [routes.pricing]: page("Pricing", "See what comes with a free Parset account."),
  [routes.about]: page("About Parset", "Learn why Parset brings SAT practice, mistake review, and progress tracking into one workspace."),
  [routes.blog]: page("Blog", "Find Parset tutorials and SAT practice resources while the blog is empty.", false),
  [routes.tutorials]: page("Parset tutorials", "Step-by-step guides to building quizzes, reviewing mistakes, and scheduling SAT practice."),
  [routes.help]: page("Help center", "Find help with your account, quizzes, mistake review, analytics, and the study calendar."),
  [routes.contact]: page("Contact Parset", "Find account help and see the status of direct Parset support."),
  [routes.privacyPolicy]: page("Privacy policy", "Read the Parset privacy policy and find contact information for privacy questions."),
  [routes.terms]: page("Terms of service", "Read the terms that apply when using Parset."),
  [routes.cookies]: page("Cookies and browser storage", "Learn how Parset uses browser storage for sign-in, preferences, and practice."),
  [routes.status]: page("Service status", "Find help with service problems and information about public monitoring."),
  [routes.dashboard]: page("Workspace overview", "Find the right signed-in page for practice, quiz history, analytics, or study planning."),
  [routes.mobile]: page("Parset on mobile", "Use Parset in your mobile browser for SAT practice."),
  [routes.gdpr]: page("Privacy requests", "Find Parset privacy disclosures and instructions for contacting us about your data."),
  [routes.careers]: page("Careers", "Find information about hiring at Parset.", false),
  [routes.press]: page("Press", "Find public information about the Parset study tools.", false),
  [routes.community]: page("Community", "Find public Parset study and help resources.", false),
  [routes.apiDocs]: page("API documentation", "Find information about availability of a public Parset API.", false),
};

export const authPages = {
  [routes.login]: page("Sign in", "Sign in to your Parset account.", false),
  [routes.signup]: page("Create an account", "Create your Parset account.", false),
  [routes.forgotPassword]: page("Reset your password", "Request a link to reset your Parset password.", false),
  [routes.resetPassword]: page("Set a new password", "Choose a new password for your Parset account.", false),
  [routes.authCallback]: page("Account confirmation", "Finish signing in to Parset.", false),
};

export const tutorialPath = (slug) => `${routes.tutorials}/${slug}`;
export const normalizePublicPath = (pathname) => pathname.replace(/\/+$/, "") || "/";
export const notFoundMeta = page("Page not found", "Find your way back to Parset.", false);

export function getPublicMeta(pathname) {
  const path = normalizePublicPath(pathname);
  if (Object.hasOwn(informationPages, path)) return informationPages[path];
  if (Object.hasOwn(authPages, path)) return authPages[path];
  if (path.startsWith(`${routes.tutorials}/`)) {
    const slug = path.slice(routes.tutorials.length + 1);
    if (Object.hasOwn(tutorialInfo, slug)) return page(...tutorialInfo[slug]);
    return notFoundMeta;
  }
  if (path.startsWith(`${routes.blog}/`) || path === routes.notFoundPage) return notFoundMeta;
  if (path.startsWith("/coming-soon/")) return page("Coming soon", "Find available Parset resources.", false);
  return null;
}

export const isInformationPath = (path) => Object.hasOwn(informationPages, normalizePublicPath(path)) ||
  path.startsWith(`${routes.tutorials}/`) || path.startsWith(`${routes.blog}/`) ||
  path.startsWith("/coming-soon/") || normalizePublicPath(path) === routes.notFoundPage;

export const publicCanonical = (pathname) => {
  const path = normalizePublicPath(pathname);
  return `${brand.origin}${path === "/" ? "/" : `${path}/`}`;
};
export const staticPublicPaths = [...Object.keys(informationPages), ...Object.keys(tutorialInfo).map(tutorialPath), ...Object.keys(authPages)];
