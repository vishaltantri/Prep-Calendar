import type { LinkType } from "./types";

const VIDEO_DOMAINS = ["youtube.com", "youtu.be", "vimeo.com", "coursera.org", "udemy.com"];
const PROBLEM_DOMAINS = [
  "leetcode.com",
  "codeforces.com",
  "codechef.com",
  "hackerrank.com",
  "atcoder.jp",
  "neetcode.io",
  "interviewbit.com",
];
const ARTICLE_DOMAINS = [
  "medium.com",
  "dev.to",
  "freecodecamp.org",
  "wikipedia.org",
  "developer.mozilla.org",
  "javascript.info",
  "css-tricks.com",
  "geeksforgeeks.org",
  "stackoverflow.com",
  "arxiv.org",
  "kaggle.com",
];

function hostMatches(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** Guess the link type from its domain and path. */
export function detectLinkType(url: string): LinkType {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "other";
  }
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const path = parsed.pathname.toLowerCase();

  if (VIDEO_DOMAINS.some((d) => hostMatches(host, d))) return "video";
  if (PROBLEM_DOMAINS.some((d) => hostMatches(host, d))) return "problem";

  if (hostMatches(host, "geeksforgeeks.org")) {
    return /\/(practice|problems)\b/.test(path) ? "problem" : "article";
  }
  if (hostMatches(host, "github.com")) {
    return "article";
  }
  if (ARTICLE_DOMAINS.some((d) => hostMatches(host, d))) {
    if (/(youtube|video|watch)/.test(path)) return "video";
    return "article";
  }
  if (/(video|watch|lecture)/.test(path)) return "video";
  if (/(problem|problemset|challenge)/.test(path)) return "problem";
  return "other";
}

/** Domain name for display, e.g. "leetcode.com". */
export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Make a readable title from a URL when no title was given. */
export function titleFromUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    const segment = parsed.pathname
      .split("/")
      .filter(Boolean)
      .pop()
      ?.replace(/\.[a-z0-9]+$/i, "")
      .replace(/[-_+]+/g, " ")
      .trim();
    if (segment) {
      return decodeURIComponent(segment).slice(0, 120);
    }
    return host;
  } catch {
    return url.slice(0, 120);
  }
}

export const LINK_TYPE_LABELS: Record<LinkType, string> = {
  video: "Video",
  article: "Article",
  problem: "Problem",
  other: "Other",
};
