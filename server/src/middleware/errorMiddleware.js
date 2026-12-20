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

  const errors = new Map([
    ['entity.parse.failed', [400, 'Malformed JSON request body']],
    ['entity.too.large', [413, 'Request body too large']]
  ])

  const [status, message] = errors.get(err.type) ?? [
    500,
    'Internal Server Error'
  ]

  return res.status(status).json({
    success: false,
    message
  })
}