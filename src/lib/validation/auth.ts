import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "Minimal 8 karakter")
  .regex(/[A-Za-z]/, "Wajib mengandung huruf")
  .regex(/\d/, "Wajib mengandung angka");

export const loginSchema = z.object({
  email: z.email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Password lama wajib diisi"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password tidak sama",
  });

export const forgotPasswordSchema = z.object({ email: z.email("Format email tidak valid") });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1).max(200),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password tidak sama",
  });

export type FormState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  success?: string;
};
