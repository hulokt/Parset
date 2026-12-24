import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { routes } from "./routes";

// GitHub Pages serves 404.html for addresses without a file, and only the ones listed there reach the app.
const page = readFileSync("public/404.html", "utf8");
const appRoute = new RegExp(page.match(/const appRoute = \/(.+)\/;/)[1]);

const appPages = [
  routes.home, routes.login, routes.signup, routes.authCallback, routes.forgotPassword, routes.resetPassword,
  routes.questions, routes.reviewMistakes, routes.today, routes.plan, routes.studyTogether, routes.studyRoom("abc-123"),
  routes.drills, routes.selector, routes.quiz, routes.quizById("abc-123"), routes.history, routes.historyById("abc-123"),
  routes.analytics, routes.calendar, routes.messages, routes.profile, routes.account, routes.accountSection(),
  routes.admin, routes.systemTestLab, routes.comingSoonBySlug("x"),
];

describe("opening an app page directly", () => {
  it.each(appPages)("%s reaches the app", (path) => expect(appRoute.test(path)).toBe(true));

  it("covers every page that App.jsx protects", () => {
    const app = readFileSync("src/app/App.jsx", "utf8");
    const keys = [...app.matchAll(/<Route path=\{routes\.(\w+)(\([^}]*\))?\}/g)].map(([, key]) => key);
    const missing = keys.filter((key) => {
      if (["root", "notFound", "notFoundPage"].includes(key)) return false;
      const value = typeof routes[key] === "function" ? routes[key]("x") : routes[key];
      return !appRoute.test(value.replace(/\/:\w+\??/g, "/x"));
    });
    expect(missing).toEqual([]);
  });

  it("still shows the not-found page for unknown addresses", () => {
    expect(appRoute.test("/nothing-here")).toBe(false);
    expect(appRoute.test("/today/extra")).toBe(false);
  });
});
