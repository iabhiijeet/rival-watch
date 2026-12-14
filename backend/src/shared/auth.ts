import { z } from 'zod';

export const AUTH_COOKIE_NAME = 'rivalwatch_session';

export const authUserSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  name: z.string().trim().min(1).max(80),
  createdAt: z.iso.datetime(),
});
export type AuthUser = z.infer<typeof authUserSchema>;

export const signupRequestSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.email().max(254),
  password: z.string().min(8).max(128),
});
export type SignupRequest = z.infer<typeof signupRequestSchema>;

export const loginRequestSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof loginRequestSchema>;

export const authUserResponseSchema = z.object({ data: authUserSchema });
export const authMeResponseSchema = z.object({ data: authUserSchema.nullable() });
