import { Quote } from "lucide-react";
import { getQuoteForDate } from "@/lib/quotes";
import { APP_TIMEZONE } from "@/lib/config";

export function QuoteCard({ now = new Date() }: { now?: Date }) {
  const quote = getQuoteForDate(now, APP_TIMEZONE);
  return (
    <div
      aria-label="Quote of the day"
      className="quote-fade-in rounded-xl border border-border bg-card p-3"
    >
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Quote className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
        Quote of the day
      </p>
      <p className="mt-1.5 text-sm font-medium leading-relaxed text-card-foreground">{quote}</p>
    </div>
  );
}
