import { ZodError } from 'zod'
import { TicketError } from '../utils/TicketError.js'
import { AuthError } from '../services/authService.js'

// Handle undefined routes
export function notFound(req, res) {
  return res.status(404).json({
    success: false,
    message: 'Route not found'
  })
}

// Centralized error handling
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err)
  }

  // Handle validation errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Invalid request data',
      errors: err.issues.map(issue => ({
        field: issue.path.join('.') || 'body',
        message: issue.message
      }))
    })
  }

  // Handle expected authentication and ticket errors
  if (err instanceof AuthError || err instanceof TicketError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message
    })
  }

  // Handle request parsing errors
  const errors = new Map([
    [
      'entity.parse.failed',
      [400, 'Malformed JSON request body']
    ],
    [
      'entity.too.large',
      [413, 'Request body too large']
    ]
  ])

  // Handle unexpected errors
  const [status, message] = errors.get(err.type) ?? [
    500,
    'Internal Server Error'
  ]

  return res.status(status).json({
    success: false,
    message
  })
}