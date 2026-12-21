import { z } from 'zod';
import { MANUAL_TARGET_STATUSES } from '../constants/releaseStatus.js';

const httpUrlSchema = z
  .string()
  .trim()
  .max(500, 'Repository URL must be 500 characters or fewer')
  .refine(
    (value) => {
      if (!value) return true;
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Repository URL must start with http:// or https://' }
  );

// Allows semver-style versions such as v1.2.0, 1.2.0, or v2.0.0-rc.1
const VERSION_REGEX = /^v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be 128 characters or fewer'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please provide a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const serviceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(80, 'Service name must be 80 characters or fewer'),
  description: z.string().trim().max(500, 'Description must be 500 characters or fewer').optional().default(''),
  repoUrl: httpUrlSchema.optional().default(''),
});

export const createReleaseSchema = z.object({
  version: z
    .string()
    .trim()
    .max(40, 'Version must be 40 characters or fewer')
    .regex(VERSION_REGEX, 'Use a version like v1.2.0, 1.2.0, or v1.2.0-rc.1'),
  notes: z.string().trim().max(2000, 'Notes must be 2000 characters or fewer').optional().default(''),
});

export const updateStatusSchema = z.object({
  status: z.enum(MANUAL_TARGET_STATUSES, {
    errorMap: () => ({
      message: `Status must be one of: ${MANUAL_TARGET_STATUSES.join(', ')}. Use the rollback endpoint to roll back production.`,
    }),
  }),
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer').optional().default(''),
});

export const rollbackSchema = z.object({
  note: z.string().trim().max(500, 'Note must be 500 characters or fewer').optional().default(''),
});

export function parseBody(schema, body) {
  return schema.parse(body ?? {});
}
