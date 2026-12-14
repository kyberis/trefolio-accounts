#!/usr/bin/env node
/**
 * Fails when a tracked file contains what looks like a real person's email
 * address. The repository is public: user emails, the maintainer's personal or
 * work address, and absolute home-directory paths must never be committed.
 *
 *   npm run pii:check
 *
 * Allowed: role addresses on project domains, RFC 2606 example domains,
 * obvious test domains, and a short list of generic placeholder local parts
 * on consumer domains (used by validation tests, e.g. "user@gmail.com").
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PERSONAL_DOMAINS = [
  "gmail.com", "googlemail.com", "hotmail.com", "outlook.com", "live.com", "windowslive.com",
  "yahoo.com", "yahoo.it", "yahoo.es", "icloud.com", "me.com", "proton.me", "protonmail.com",
  "gmx.com", "gmx.de", "gmx.net", "eclipso.eu", "yzcalo.com", "aol.com", "uber.com",
];
const PLACEHOLDER_LOCAL_PARTS = new Set([
  "user", "person", "normal", "test", "testuser42", "john", "jane", "someone", "name",
  "alex.kumar", "emma.w", "lucas.b", "sophie.m", "maria.garcia",
]);
const SKIP = [/package-lock\.json$/, /\.(png|jpe?g|gif|webp|ico|pdf|mp4|woff2?|ttf|bin)$/i, /^scripts\/check-pii\.mjs$/];
const EMAIL_RE = /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}/g;
const HOME_RE = /\/Users\/[a-z][a-z0-9_-]+\/|\/home\/[a-z][a-z0-9_-]+\//g;
const HOME_OK = /\/Users\/(you|me|runner|example|USER|name)\/|\/home\/(you|runner|node|user|example)\//;

const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter((f) => f && !SKIP.some((re) => re.test(f)));

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch {
    continue;
  }
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    for (const m of line.matchAll(EMAIL_RE)) {
      const [local, domain] = m[0].toLowerCase().split("@");
      if (PERSONAL_DOMAINS.includes(domain) && !PLACEHOLDER_LOCAL_PARTS.has(local)) {
        problems.push(`${file}:${i + 1}: personal email address`);
      }
    }
    for (const m of line.matchAll(HOME_RE)) {
      if (!HOME_OK.test(m[0])) problems.push(`${file}:${i + 1}: absolute home-directory path`);
    }
  });
}

if (problems.length) {
  console.error("Personal data found in tracked files (the repo is public):");
  for (const p of problems) console.error("  " + p);
  console.error("\nUse an @example.com address, an env var, or a relative path instead.");
  process.exit(1);
}
console.log(`pii:check passed (${files.length} files).`);
