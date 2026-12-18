import { z } from "zod";
import { isValidDateString } from "./dates";
import { TASK_COLORS } from "./colors";
import { MAX_URL_LENGTH, normalizeUrl } from "./bulkPaste";

export const linkTypeEnum = z.enum(["video", "article", "problem", "other"]);
export const colorEnum = z.enum(TASK_COLORS as [string, ...string[]]);
export const roleEnum = z.enum(["user", "admin"]);

export const dateStringSchema = z
  .string()
  .refine((v) => isValidDateString(v), { message: "Invalid date (use yyyy-MM-dd)" });

export const urlSchema = z
  .string()
  .transform((v) => v.trim())
  .refine((v) => normalizeUrl(v) !== null, {
    message: "URL must start with http:// or https://",
  });

export const taskSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(1, "Title is required").max(100, "Title is too long"),
  description: z
    .string()
    .trim()
    .max(1000, "Description is too long")
    .optional()
    .transform((v) => (v ? v : undefined)),
  color: colorEnum,
  category: z
    .string()
    .trim()
    .max(50, "Category is too long")
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export const taskIdSchema = z.object({ id: z.string().uuid("Invalid task") });

export const linkSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  url: urlSchema,
  type: linkTypeEnum,
});

export const linkIdSchema = z.object({
  id: z.string().uuid("Invalid link"),
  title: z.string().trim().min(1, "Title is required").max(200, "Title is too long"),
  url: urlSchema,
  type: linkTypeEnum,
});

export const bulkLinkSchema = z.object({
  entryIds: z.array(z.string().uuid()).min(1, "Select at least one entry"),
  links: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Title is required").max(200),
        url: z
          .string()
          .transform((v) => v.trim())
          .refine((v) => normalizeUrl(v) !== null, {
            message: "URL must start with http:// or https://",
          }),
        type: linkTypeEnum,
      }),
    )
    .min(1, "Add at least one link"),
});

export const entryIdSchema = z.object({ entryId: z.string().uuid("Invalid entry") });

export const moveEntrySchema = z.object({
  entryId: z.string().uuid(),
  date: dateStringSchema,
});

export const reorderLinksSchema = z.object({
  entryId: z.string().uuid(),
  orderedIds: z.array(z.string().uuid()).min(1),
});

export const scheduleSchema = z
  .object({
    taskId: z.string().uuid("Pick a task"),
    weekdays: z.array(z.number().int().min(1).max(7)).min(1, "Pick at least one weekday"),
    start: dateStringSchema,
    end: dateStringSchema,
  })
  .refine((v) => v.start <= v.end, {
    message: "End date must be on or after the start date",
    path: ["end"],
  });

export const copyLastWeekSchema = z.object({
  weekStart: dateStringSchema,
  includeLinks: z.boolean(),
});

export const roleSchema = z.object({
  userId: z.string().uuid(),
  role: roleEnum,
});

export const completionSchema = z.object({
  entryId: z.string().uuid(),
  completed: z.boolean(),
});

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}

export const MAX_URL = MAX_URL_LENGTH;
