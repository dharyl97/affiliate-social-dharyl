import { z } from "zod";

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
  name: z.string().trim().optional(),
  description: z.string().trim().min(2, "Content is required"),
  affiliateUrl: z.string().trim().url("Enter a valid Shopee affiliate URL"),
  imageUrls: z.array(z.string().trim().url()).min(1, "Upload at least one image").max(10, "Upload up to 10 images"),
  originalPrice: z.string().optional(),
  discountedPrice: z.string().optional(),
  category: z.string().trim().optional(),
  status: z.enum(["active", "inactive", "archived"]).optional(),
});

export const contentSchema = z.object({
  title: z.string().trim().optional(),
  productId: z.string().uuid().or(z.literal("")).optional(),
  caption: z.string().trim().min(2, "Content is required"),
  affiliateLink: z.string().trim().url("Enter a valid Shopee affiliate URL"),
  imageUrls: z.array(z.string().trim().url()).min(1, "Upload at least one image").max(10, "Upload up to 10 images"),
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
  weekdays: z.array(z.number().int().min(0).max(6)).min(1, "Select at least one day"),
  batchTimes: z
    .array(z.string().regex(/^\d{2}:\d{2}$/, "Enter a valid time"))
    .min(1, "Add at least one posting time")
    .max(6, "Use up to 6 posting times"),
  staggerHours: z.number().min(0).max(6),
  groupIds: z.array(z.string().uuid()),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type GroupInput = z.infer<typeof groupSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type ContentInput = z.infer<typeof contentSchema>;
export type ScheduleInput = z.infer<typeof scheduleSchema>;
