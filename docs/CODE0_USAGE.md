# AI-Assisted Development Experience – Code0

## Project: ResolveHub
## Developer: Prabhav Saxena

This document describes how I used the Code0 VS Code
extension during the development of ResolveHub, including
the recommendations received, independent verification
and implementation decisions.

---

## Activity 1 – Project Architecture and Planning

### Objective

To analyze the initial MERN project structure and establish
a maintainable implementation plan before developing the
application.

### How I Used Code0

I asked Code0 to inspect the existing frontend and backend
dependencies, review the project structure and recommend
database schemas, REST API endpoints, authorization rules
and an implementation sequence.

### Code0 Contribution

Code0 identified missing backend components and recommended
four primary MongoDB collections:

- User
- Ticket
- Comment
- ActivityLog

It also suggested a modular backend architecture,
role-based access control, input validation, database
indexing and centralized error handling.

Code0 highlighted potential issues involving unauthorized
ticket access, role escalation, password exposure and
unrestricted pagination.

### Independent Verification

I manually reviewed the frontend and backend package.json
files to confirm that the dependencies required for
development, authentication, database integration and
testing were available.

I reviewed the proposed database relationships and
authorization rules against the project requirements.

I decided to introduce admin-controlled ticket assignment,
soft deletion, ticket categorization and incremental
implementation to improve maintainability and access control.

### Design Decisions

The proposed architecture was refined to include:

- ResolveHub-specific ticket numbering.
- Ticket category classification.
- Admin-controlled ticket assignment.
- Soft deletion for ticket records.
- Separate passwordHash fields.
- Incremental implementation and testing.

### Outcome

A structured development roadmap was established for
backend development, authentication, ticket management,
frontend integration and testing.

### Evidence

![Code0 Architecture Review](screenshots/code0-01-architecture.png)


---

## Activity 2 - Express startup and MongoDB connectivity

Code0 drafted the database connection, Express app and server entry point.
I reviewed how those files work together, corrected the environment file
path and imports with additional AI assistance, and finished the health
endpoint. I ran the server and checked that the startup log reported a
successful connection and that GET `/api/health` returned `database: connected`.

The connection check alone could not confirm which database the application
used. During the authentication tests, adding the explicit `resolvehub`
database name to the connection string fixed the failed writes. The
[authentication run](screenshots/postman-auth-results.png) then passed.

[Code0 backend task](screenshots/code0-02-backend.png) |
[Server startup](screenshots/backend-startup.png) |
[Health check](screenshots/api-health.png)

## Activity 3 - Express error handling

This was a separate task in the same Code0 backend plan as Activity 2.
Code0 drafted `server/src/middleware/errorMiddleware.js`. Its 404 handler
sent a response and then forwarded another error. Its malformed JSON check
also used `express.jsonSyntaxError`, which is not an Express error class.

With additional AI assistance I changed the 404 handler to return immediately
and mapped the parser's `entity.parse.failed` and `entity.too.large` error
types to HTTP 400 and 413. Unexpected failures return a generic 500 response.

I checked an unknown URL in the browser and verified that invalid registration
data returned HTTP 400. The [error response tests](../server/tests/errorMiddleware.test.js)
exercise the actual app with an unknown route, malformed JSON and an oversized
request. These regression tests were added separately from the Code0 draft.

[Unknown route response](screenshots/api-error-handling.png) |
[Final middleware](../server/src/middleware/errorMiddleware.js)

Code0 reached the OpenRouter free request limit during backend work.
I also used ChatGPT/Codex for implementation, debugging and testing.

## Activity 4 - Review of sign-in and ticket permissions

I asked Code0 for a read-only review of the React entry point, Axios client,
authentication middleware and two ticket services. Code0 questioned how the
application handled missing tokens, role checks, pagination and concurrent edits.
It also suggested moving the access token to an HttpOnly cookie.

### What the review changed

The original client could construct a header with the value `Bearer null`
while signed out. Login used a separate Axios client, so this did not prove
that the header was sent. The private client now requires a token with the
expected three-part format. The server still checks the signature, expiry
and account status.

The New ticket button and route now share one permission decision. Only
customers and admins can open the form. An agent who opens `/tickets/new`
directly returns to the ticket list.

### How to verify the findings

- [App.jsx](../client/src/App.jsx) memoizes the client and clears the matching
  session on a protected 401. [Client tests](../client/tests/api.test.js) check
  missing or malformed tokens, header isolation, and 401 versus 403 and 500.
- [Ticket routes](../server/src/routes/ticketRoutes.js) and the
  [workflow service](../server/src/services/ticketWorkflowService.js) both
  enforce admin-only assignment. The service also checks the assignee before
  work starts. [API tests](../server/tests/ticketApi.test.js) cover both cases.
- [Query validation](../server/src/validators/ticketValidator.js) already
  rejects unknown filters and caps the page size at 100. See the
  [validation tests](../server/tests/ticketValidation.test.js).

### Decisions and limitations

The signing and verification code both use HS256. The startup check for
`JWT_SECRET` and the centralized error handler are already in place.
Ticket numbers remain unique but can have gaps after a failed write.
`isModified()` detects changes to a document. The edit API does not require
a version from the caller, so a later edit can still replace an earlier change.

This review kept the existing bearer-token API for the demo. Session storage
remains accessible to same-origin JavaScript. Switching to cookies would also
require a design for request forgery protection and sign-out.
