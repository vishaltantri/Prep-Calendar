import Link from "next/link";
import { Code2 } from "lucide-react";
import { GITHUB_URL } from "@/lib/config";

export function SiteFooter() {
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6">
        <p>Prep Calendar · study together, every day.</p>
        <Link
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg hover:text-foreground"
        >
          <Code2 className="h-4 w-4" />
          <span>GitHub</span>
        </Link>
      </div>
    </footer>
  );
}
