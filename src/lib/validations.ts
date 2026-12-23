import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .url("Enter a valid URL")
  .or(z.literal(""))
  .optional();

export const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const signupSchema = loginSchema.extend({
  fullName: z.string().trim().min(2, "Enter your name"),
});

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name"),
  timezone: z.string().min(1),
});

export const groupSchema = z.object({
  name: z.string().trim().min(2, "Group name is required"),
  url: z
    .string()
    .trim()
    .url("Enter a valid Facebook Group URL")
    .refine((value) => value.includes("facebook.com"), "URL must be a Facebook link"),
  description: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  facebookAccountId: z.string().uuid().or(z.literal("")).optional(),
  facebookPageId: z.string().uuid().or(z.literal("")).optional(),
  isEnabled: z.boolean(),
  allowsPageParticipation: z.boolean(),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "Product name is required"),
  description: z.string().trim().optional(),
  affiliateUrl: z.string().trim().url("Enter a valid Shopee affiliate URL"),
  imageUrl: optionalUrl,
  originalPrice: z.string().optional(),
  discountedPrice: z.string().optional(),
  category: z.string().trim().optional(),
  status: z.enum(["active", "inactive", "archived"]),
});

export const contentSchema = z.object({
  title: z.string().trim().min(2, "Title is required"),
  productId: z.string().uuid().or(z.literal("")).optional(),
  caption: z.string().trim().optional(),
  affiliateLink: optionalUrl,
  imageUrl: optionalUrl,
  facebookPageId: z.string().uuid().or(z.literal("")).optional(),
  groupIds: z.array(z.string().uuid()),
  status: z.enum([
    "draft",
    "pending_approval",
    "approved",
    "scheduled",
    "published",
    "failed",
  ]),
});

export const scheduleSchema = z.object({
  contentPostId: z.string().uuid("Select content"),
  facebookPageId: z.string().uuid("Select a Facebook Page"),
  scheduledLocal: z.string().min(1, "Select a date and time"),
  recurrenceRule: z.enum(["none", "daily", "weekly", "monthly"]),
  recurrenceEndLocal: z.string().optional(),
  groupIds: z.array(z.string().uuid()),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type GroupInput = z.infer<typeof groupSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type ContentInput = z.infer<typeof contentSchema>;
export type ScheduleInput = z.infer<typeof scheduleSchema>;
