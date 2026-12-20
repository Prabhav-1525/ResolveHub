import {
  registerSchema,
  loginSchema
} from '../validators/authValidator.js'

import {
  registerUser,
  loginUser,
  getPublicUser
} from '../services/authService.js'

// Register a new user
export async function register(req, res) {
  const input = registerSchema.parse(req.body)

  const user = await registerUser(input)

  return res.status(201).json({
    success: true,
    user
  })
}

// Login an existing user
export async function login(req, res) {
  const input = loginSchema.parse(req.body)

  const { user, token } = await loginUser(input)

  res.set('Cache-Control', 'no-store')

  return res.status(200).json({
    success: true,
    user,
    token
  })
}

// Retrieve authenticated user profile
export function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: getPublicUser(req.user)
  })
}