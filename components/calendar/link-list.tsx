import { Code2, ExternalLink, FileText, Link2, PlayCircle } from "lucide-react";
import type { LinkType, Resource } from "@/lib/types";
import { domainOf } from "@/lib/linkType";

export function LinkTypeIcon({ type, className }: { type: LinkType; className?: string }) {
  const cls = className ?? "h-4 w-4";
  if (type === "video") return <PlayCircle className={cls} aria-hidden="true" />;
  if (type === "article") return <FileText className={cls} aria-hidden="true" />;
  if (type === "problem") return <Code2 className={cls} aria-hidden="true" />;
  return <Link2 className={cls} aria-hidden="true" />;
}

export function ResourceLink({ resource }: { resource: Resource }) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-start gap-3 rounded-xl border border-border bg-background/60 p-3 transition hover:border-primary/40 hover:bg-accent/50"
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-hover:text-primary">
        <LinkTypeIcon type={resource.type} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">{resource.title}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {resource.type} · {domainOf(resource.url)}
        </span>
      </span>
      <ExternalLink
        className="mt-1 h-4 w-4 shrink-0 text-muted-foreground group-hover:text-primary"
        aria-hidden="true"
      />
    </a>
  );
}
