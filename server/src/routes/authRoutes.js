import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'

import {
  register,
  login,
  getMe
} from '../controllers/authController.js'

import {
  authenticate
} from '../middleware/authMiddleware.js'

const router = Router()

// Rate limiting for authentication endpoints
function authLimiter(
  limit,
  skipSuccessfulRequests = false
) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests,
    standardHeaders: 'draft-7',
    legacyHeaders: false,

    message: {
      success: false,
      message: 'Too many attempts. Please try again later.'
    }
  })
}

// Register a new user
router.post(
  '/register',
  authLimiter(5),
  register
)

// Login existing user
router.post(
  '/login',
  authLimiter(10, true),
  login
)

// Retrieve authenticated user profile
router.get(
  '/me',
  authenticate,
  getMe
)

export default router