import { z } from 'zod'
import bcrypt from 'bcryptjs'

// Email validation
const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email())

// Password validation
const password = z
  .string()
  .min(8, 'Password must contain at least 8 characters')
  .refine(
    (value) => !bcrypt.truncates(value),
    'Password must not exceed 72 bytes'
  )

// Registration validation
export const registerSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(80, 'Name cannot exceed 80 characters'),

  email,

  password
})

// Login validation
export const loginSchema = z.strictObject({
  email,
  password
})