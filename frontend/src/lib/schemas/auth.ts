import { z } from "zod";

export const signInPasswordSchema = z.string().min(1, "auth_password_required");

export const passwordSchema = z.string().min(6, "auth_password_min_6");

export const signInSchema = z.object({
  email: z.string().email("auth_invalid_email"),
  password: signInPasswordSchema,
});

export const registerSchema = z
  .object({
    fullName: z.string().min(1, "auth_full_name_required"),
    email: z.string().email("auth_invalid_email"),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "auth_password_mismatch",
    path: ["confirmPassword"],
  });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "auth_password_mismatch",
    path: ["confirmPassword"],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
