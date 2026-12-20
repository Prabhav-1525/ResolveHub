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

## Activity 2 – Backend Development and MongoDB Integration

### Objective

To establish a maintainable Express.js backend, integrate
MongoDB Atlas and implement centralized error handling
with an API health monitoring endpoint.

### How I Used Code0

I used Code0 to generate the initial backend architecture
and implement database connectivity, Express middleware,
server initialization and error handling.

I provided specific requirements for modular architecture,
environment configuration and secure error responses.

### Code0 Contribution

Code0 generated the initial implementation of:

- Database connection configuration
- Express application setup
- Server initialization
- Centralized error handling middleware

### Challenges Encountered

During development, Code0 encountered repository indexing
issues and an OpenRouter daily usage limit.

The initial generated implementation also contained
incorrect middleware imports, an invalid JSON error check
and an incorrect environment file path.

### Debugging and Corrections

With additional AI-assisted review, I corrected the
following issues:

- Replaced incorrect default imports with named imports.
- Corrected environment variable initialization.
- Fixed duplicate response handling in the 404 middleware.
- Implemented Express request parsing error handling.
- Completed the health monitoring endpoint.
- Improved database connection error reporting.

### Independent Verification

I started the backend using npm run dev and confirmed
successful MongoDB connectivity.

I manually checked the health endpoint and an invalid
API route through the browser.

Additional AI-assisted HTTP tests verified malformed
JSON handling and request payload limits.

### Final Outcome

The Express backend successfully connects to MongoDB
Atlas and provides a functional health monitoring API
with centralized error handling.

### Evidence

![Code0 Backend](screenshots/code0-02-backend.png)

![Backend Startup](screenshots/backend-startup.png)

![Health API](screenshots/api-health.png)

![Error Handling](screenshots/api-error-handling.png)