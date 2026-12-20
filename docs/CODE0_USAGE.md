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
The three activities above describe work from the planning and backend
sessions. I also used ChatGPT/Codex for implementation, debugging and testing.
