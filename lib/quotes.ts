import { todayString } from "./dates";

/** Add new quotes here, in any order. The list cycles through every quote before repeating. */
export const QUOTES: readonly string[] = [
  "We study together, we grow together.",
  "Alone we go fast, together we go far.",
  "You don't have to do it alone. Your team is right here.",
  "Teamwork makes the dream work.",
  "Hard problems feel smaller when friends are beside you.",
  "Show up today, and let your team show up with you.",
  "Consistency is key, and it's easier with people who keep you going.",
  "Don't worry about the result. Give your best and keep moving together.",
  "Every small step you take together adds up to big success.",
  "A team that studies together succeeds together.",
  "Strong teams are built by people who lift each other up.",
  "If you fall behind today, your friends will help you catch up.",
  "Learning is better when it's shared.",
  "Explaining something to a friend is the fastest way to learn it.",
  "Your success is our success. Keep going.",
  "Together we can crack any problem.",
  "One day at a time, one problem at a time, one team.",
  "Cheer for each other. Everyone's progress counts.",
  "The best study partner is the one who keeps showing up.",
  "Hard work pays off, and it pays off even more when we work together.",
  "Progress, not perfection, and we make it together.",
  "Stuck on a problem? Ask your team. That's what we're here for.",
  "Small wins today become big wins tomorrow, for all of us.",
  "Together, every day of practice moves us closer to the goal.",
  "Be the reason your friend doesn't give up today.",
  "Every expert was once a beginner who had good people around them.",
  "Keep going. Your effort and your team's effort are adding up.",
  "The journey is long, but it's lighter with good company.",
  "Build your career one day at a time, and build it together.",
  "We rise by lifting each other.",
  "Failing a problem is just collecting data for the next attempt, and we try again together.",
  "Stay consistent. Your future self and your team will thank you.",
  "Success is a team sport.",
  "Share what you know, learn what you don't, grow together.",
  "Rest if you must, but don't quit, and don't leave anyone behind.",
  "Today's practice is tomorrow's confidence, for the whole team.",
  "Dream big, start small, move together.",
  "Great things are never done alone.",
  "Your only competition is who you were yesterday, and your teammates are cheering for you.",
  "Prep together. Build your career.",
];

/** First day of the quote cycle (day index 0). */
export const QUOTE_START_DATE = "2027-01-01";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function dayNumber(dateStr: string): number {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / MS_PER_DAY;
}

/**
 * Returns the quote for the given moment, using the calendar day in `timeZone`.
 * Same day (in that time zone) gives the same quote; it changes at midnight there.
 * The index is deterministic, so server and client render the same text.
 */
export function getQuoteForDate(date: Date, timeZone: string): string {
  const dateStr = todayString(date, timeZone);
  const daysSinceStart = dayNumber(dateStr) - dayNumber(QUOTE_START_DATE);
  const index = ((daysSinceStart % QUOTES.length) + QUOTES.length) % QUOTES.length;
  return QUOTES[index];
}
