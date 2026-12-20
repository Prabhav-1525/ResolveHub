// Only errors explicitly created for clients should expose their messages.
export class TicketError extends Error {
  constructor(statusCode, message) {
    super(message)
    this.name = 'TicketError'
    this.statusCode = statusCode
  }
}
