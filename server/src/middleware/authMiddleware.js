import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import User from '../models/User.js'
import { AuthError } from '../services/authService.js'

// Verify JWT and authenticate the user
export async function authenticate(req, res, next) {
  const header = req.get('Authorization') || ''

  const match = /^Bearer +(\S+)$/i.exec(header)

  if (!match) {
    throw new AuthError('Bearer token required', 401)
  }

  const secret = process.env.JWT_SECRET

  if (!secret) {
    throw new Error('Missing JWT_SECRET')
  }

  let claims

  try {
    claims = jwt.verify(match[1], secret, {
      algorithms: ['HS256']
    })
  } catch {
    throw new AuthError('Invalid or expired token', 401)
  }

  // Validate token contents
  if (
    typeof claims?.sub !== 'string' ||
    !mongoose.isObjectIdOrHexString(claims.sub) ||
    !Number.isFinite(claims.exp)
  ) {
    throw new AuthError('Invalid token', 401)
  }

  // Retrieve the current user from MongoDB
  const user = await User.findById(claims.sub)

  if (!user?.isActive) {
    throw new AuthError('Account unavailable', 401)
  }

  // Attach authenticated user to the request
  req.user = user

  next()
}


// Restrict access based on user roles
export function authorize(...roles) {
  return (req, res, next) => {

    if (!req.user) {
      throw new AuthError('Login required', 401)
    }

    if (!roles.includes(req.user.role)) {
      throw new AuthError('Access denied', 403)
    }

    next()
  }
}