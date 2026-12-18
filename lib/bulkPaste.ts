import { detectLinkType, titleFromUrl } from "./linkType";
import type { LinkType } from "./types";

export interface ParsedLinkLine {
  title: string;
  url: string;
  type: LinkType;
  valid: boolean;
  error?: string;
}

export const MAX_URL_LENGTH = 2048;

/** Validate that a URL uses http or https. Returns the trimmed URL or null. */
export function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return trimmed;
  } catch {
    return null;
  }
}

/**
 * Parse pasted lines. Each line is either:
 *   Title | URL
 *   URL
 * Returns one item per non-empty line with auto-detected type.
 */
export function parseBulkPaste(text: string): ParsedLinkLine[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      let title = "";
      let rawUrl = line;

      // Split on the last "|" so titles may contain "|" (rare) but URLs never do.
      const pipeIndex = line.lastIndexOf("|");
      if (pipeIndex !== -1) {
        title = line.slice(0, pipeIndex).trim();
        rawUrl = line.slice(pipeIndex + 1).trim();
      }

      const url = normalizeUrl(rawUrl);
      if (!url) {
        return {
          title: title || rawUrl || line,
          url: rawUrl,
          type: "other" as LinkType,
          valid: false,
          error: "URL must start with http:// or https://",
        };
      }
      return {
        title: title || titleFromUrl(url),
        url,
        type: detectLinkType(url),
        valid: true,
      };
    });
}
