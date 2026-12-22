import { expect, it } from "vitest";
import { webOrigin } from "../_shared/webOrigin.js";
import { calendarOrigins, matchesCalendarRequest } from "./compatibility.ts";

const settings = (env: Record<string, string>) => calendarOrigins(key => env[key]);

it("keeps the production default and accepts an existing Calendar deployment", () => {
  expect([...settings({}).origins]).toEqual([webOrigin]);
  const { production, origins } = settings({
    PESCO_WEB_ORIGIN: "https://previous.example/",
    PESCO_CALENDAR_DEVELOPMENT_ORIGINS: "http://localhost:5173, http://localhost:5174",
  });
  expect(production).toBe("https://previous.example");
  expect([...origins]).toEqual([production, "http://localhost:5173", "http://localhost:5174"]);
});

it("uses Parset settings without keeping superseded OAuth destinations", () => {
  const env = {
    PARSET_WEB_ORIGIN: "https://current.example",
    PARSET_CALENDAR_DEVELOPMENT_ORIGINS: "http://localhost:5174",
    PESCO_WEB_ORIGIN: "https://previous.example",
    PESCO_CALENDAR_DEVELOPMENT_ORIGINS: "http://localhost:5173",
  };
  expect([...settings(env).origins]).toEqual(["https://current.example", "http://localhost:5174"]);
  expect([...settings({ ...env, PARSET_CALENDAR_DEVELOPMENT_ORIGINS: "" }).origins]).toEqual(["https://current.example"]);
});

it("only accepts a retried Google event with the matching private request ID", () => {
  expect(matchesCalendarRequest({ parsetRequest: "abc" }, "abc")).toBe(true);
  expect(matchesCalendarRequest({ pescoRequest: "abc" }, "abc")).toBe(true);
  expect(matchesCalendarRequest({ parsetRequest: "other", pescoRequest: "abc" }, "abc")).toBe(false);
  expect(matchesCalendarRequest(undefined, "abc")).toBe(false);
});
