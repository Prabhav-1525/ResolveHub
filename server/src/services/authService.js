import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomBytes } from 'node:crypto'
import User from '../models/User.js'

const SALT_ROUNDS = 12

const dummyHash = bcrypt.hash(
  randomBytes(32).toString('hex'),
  SALT_ROUNDS
)

// Create application-specific authentication errors
export class AuthError extends Error {
  constructor(message, statusCode) {
    super(message)
    this.name = 'AuthError'
    this.statusCode = statusCode
  }
}

// Return only safe user information
export function getPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  }
}

// Generate JWT access token
function generateToken(user) {
  const secret = process.env.JWT_SECRET

  if (!secret) {
    throw new Error('JWT_SECRET is missing')
  }

  return jwt.sign(
    {
      sub: user.id
    },
    secret,
    {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN || '1d'
    }
  )
}

// Register a new user
export async function registerUser({
  name,
  email,
  password
}) {
  const existingUser = await User.exists({ email })

  if (existingUser) {
    throw new AuthError(
      'Email is already registered',
      409
    )
  }

  const passwordHash = await bcrypt.hash(
    password,
    SALT_ROUNDS
  )

  try {
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'user'
    })

    return getPublicUser(user)

  } catch (error) {
    if (error.code === 11000) {
      throw new AuthError(
        'Email is already registered',
        409
      )
    }

    throw error
  }
}

// Authenticate an existing user
export async function loginUser({
  email,
  password
}) {
  const user = await User.findOne({ email })
    .select('+passwordHash')

  const passwordMatches = await bcrypt.compare(
    password,
    user?.passwordHash ?? await dummyHash
  )

  if (!user || !user.isActive || !passwordMatches) {
    throw new AuthError(
      'Invalid email or password',
      401
    )
  }

  const token = generateToken(user)

  return {
    user: getPublicUser(user),
    token
  }
}