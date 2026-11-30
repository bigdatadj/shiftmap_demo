// Every screen file under src/app must be covered by the login gate (src/lib/protected-routes.ts).
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { test } from "node:test";
import { APP_ROUTES, AUTH_ROUTES, PUBLIC_ROUTES } from "../src/lib/protected-routes.ts";

const APP_DIR = new URL("../src/app/", import.meta.url).pathname;

function screens(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return screens(full);
    if (!name.endsWith(".tsx") || name === "_layout.tsx") return [];
    return [relative(APP_DIR, full).replace(/\.tsx$/, "")];
  });
}

test("every screen is gated, auth-only or an explicit public deep link", () => {
  const known = [...APP_ROUTES, ...AUTH_ROUTES, ...PUBLIC_ROUTES];
  const missing = screens(APP_DIR).filter((s) => !s.startsWith("(tabs)/") && !known.includes(s));
  assert.deepEqual(missing, [], `Add these screens to src/lib/protected-routes.ts: ${missing.join(", ")}`);
});

test("tab screens sit under the gated (tabs) group", () => {
  assert.ok(APP_ROUTES.includes("(tabs)"));
  assert.ok(screens(APP_DIR).some((s) => s.startsWith("(tabs)/")));
});

test("no route is both gated and public", () => {
  const overlap = APP_ROUTES.filter((r) => AUTH_ROUTES.includes(r) || PUBLIC_ROUTES.includes(r));
  assert.deepEqual(overlap, []);
});
