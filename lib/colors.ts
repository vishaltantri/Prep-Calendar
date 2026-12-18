import type { TaskColor } from "./types";

export const TASK_COLORS: TaskColor[] = [
  "blue",
  "green",
  "purple",
  "orange",
  "pink",
  "teal",
  "red",
  "yellow",
];

export const TASK_COLOR_LABELS: Record<TaskColor, string> = {
  blue: "Blue",
  green: "Green",
  purple: "Purple",
  orange: "Orange",
  pink: "Pink",
  teal: "Teal",
  red: "Red",
  yellow: "Yellow",
};

/** CSS class that sets --tc (the task colour variable) for a palette colour. */
export function colorClass(color: string): string {
  return TASK_COLORS.includes(color as TaskColor) ? `tc-${color}` : "tc-blue";
}

/** Soft tinted chip background with a readable text colour. */
export function chipClass(color: string): string {
  return `chip ${colorClass(color)}`;
}
