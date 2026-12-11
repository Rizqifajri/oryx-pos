import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  CORS_ORIGIN: z.string().min(1),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("24h"),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET_NAME: z.string().optional(),
  R2_PUBLIC_URL: z.string().url().optional(),
  // Midtrans Payment Gateway
  MIDTRANS_SERVER_KEY: z.string().min(1),
  MIDTRANS_CLIENT_KEY: z.string().min(1),
  MIDTRANS_IS_PRODUCTION: z
    .enum(["true", "false"])
    .default("false")
    .transform((val) => val === "true"),
  FRONTEND_URL: z.string().url().optional(),
  // Resend Email Service
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(1).default("Oryx POS <onboarding@resend.dev>"),
  EMAIL_TEMPLATE_ID_VERIFICATION: z.string().min(1).optional(),
  EMAIL_TEMPLATE_ID_RESET_PASSWORD: z.string().min(1).optional(),
  EMAIL_TEMPLATE_ID_FORGOT_PASSWORD: z.string().min(1).optional(),
  EMAIL_TEMPLATE_ID_INVITATION: z.string().min(1).optional(),
  SUBSCRIPTION_NOTIFY_EMAIL: z.string().min(1).optional(),
});

export const env = schema.parse(process.env);
