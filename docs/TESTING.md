# ResolveHub – Testing Documentation

## 1. Backend Foundation Testing

### Testing Environment

- Node.js 24
- Express.js 5
- MongoDB Atlas
- Mongoose 9
- Supertest
- Windows PowerShell

### Test Results

| Test ID | Test Scenario | Expected | Actual | Result |
|---------|---------------|----------|--------|--------|
| TC-01 | MongoDB connection | Connected | Connected | Pass |
| TC-02 | GET /api/health | 200 | 200 | Pass |
| TC-03 | GET /api/invalid | 404 | 404 | Pass |
| TC-04 | Malformed JSON | 400 | 400 | Pass |
| TC-05 | Payload exceeding 1 MB | 413 | 413 | Pass |
| TC-06 | Disconnected database | 503 | 503 | Pass |

### Testing Methods

The running backend was checked using HTTP requests.
Malformed JSON and oversized payloads were tested
against the live local server.

The disconnected database scenario was verified
separately using Supertest with an isolated Express
application instance.

The health endpoint checks the Mongoose connection state. Sections 2 through 4
cover authentication, data persistence and ticket workflows separately.

## 2. Authentication and Authorization Testing

### Automated Middleware Testing

Testing Framework: Vitest and Supertest

| Test Case | Expected | Result |
|-----------|----------|--------|
| Missing JWT | 401 | Pass |
| Expired JWT | 401 | Pass |
| Disabled account | 401 | Pass |
| Valid profile access | 200 | Pass |
| Unauthorized admin access | 403 | Pass |
| Authorized admin access | 200 | Pass |

### Postman API Integration Testing

| Test Case | HTTP Status | Result |
|-----------|-------------|--------|
| User registration | 201 | Pass |
| Duplicate registration | 409 | Pass |
| Invalid email | 400 | Pass |
| Short password | 400 | Pass |
| Unauthorized role assignment | 400 | Pass |
| Incorrect password | 401 | Pass |
| Successful login | 200 | Pass |
| Authenticated profile | 200 | Pass |
| Invalid JWT | 401 | Pass |
| Missing authentication | 401 | Pass |

### Test Summary

- Middleware tests: 6/6 passed
- Postman integration tests: 10/10 passed
- Overall success rate: 100%
- Postman execution time: 4.289 seconds

### Bug Identified and Resolved

The initial MongoDB connection string did not explicitly
specify the application database. This caused the
application to select the default test database instead
of the authorized resolvehub database.

The connection string was corrected to explicitly
reference the resolvehub database.

After correcting the configuration, all ten Postman
integration tests passed successfully.

### Testing Evidence

![Middleware Tests](screenshots/auth-middleware-tests.png)

![Postman Results](screenshots/postman-auth-results.png)

## 3. Backend regression suite

From the repository root run `npm.cmd --prefix server test`, or run `npm.cmd test`
inside `server`. Install development dependencies first. Both commands use the
same MongoDB executable cache in `server/node_modules/.cache/mongodb-memory-server`.
Tests start temporary databases and do not require Atlas credentials.

On the first run, the pretest script prepares the executable before Vitest starts
its setup timers. If the first download is interrupted, check network access and
rerun the command. A setup timeout can skip an entire suite. Check both the
number of passed tests and the number skipped before treating the run as complete.

The current backend suite passed 77 tests across nine files.

| Coverage | Passed |
| --- | ---: |
| Authentication middleware and integration | 10 |
| Ticket validation, models and history | 17 |
| Ticket API and lifecycle | 21 |
| Discussion, internal notes and latest-page visibility | 14 |
| Express error responses | 3 |
| Dashboard queries and permissions | 12 |

[Earlier dashboard milestone (72 tests)](screenshots/dashboard-api-tests.png)

## 4. Postman ticket lifecycle

Run the [ticket collection](postman/ResolveHub_Tickets.postman_collection.json)
against a temporary local replica set. This lets MongoDB run transactions without
touching Atlas. The public sample accounts only exist in that temporary database.
The script generates a new signing secret each time. It does not read `.env`.

1. From `server`, run `node scripts/postmanServer.js` and wait for "Postman ready".
2. Import the ticket collection into Postman Desktop. Leave the URLs on 127.0.0.1
   port 5051. The development API on port 5000 is separate.
3. Run the entire collection locally in order, with no environment and one iteration.
   Leave variable persistence and response storage off. IDs and tokens are set
   during the run. Sending individual requests skips that setup.
4. Expect 42 passing tests. Some requests deliberately expect errors including
   403 for a forbidden action and 404 for a ticket hidden from the caller.
5. Press Enter in the server terminal to stop the fixture. If a run stopped early, restart the fixture
   before trying again so previous tickets cannot affect dashboard totals.

| Requests | Checks |
| --- | --- |
| 01-08 | Connectivity, four sign-ins, authentication and the agent directory |
| 09-19 | Validation, creation, editing, assignment, restricted views, search and dashboard counts |
| 20-29 | Status rules, public replies and internal-note privacy across three views |
| 30-42 | Resolution, reopening, closure, soft deletion and dashboard cleanup |

Save only the run summary as evidence. Avoid publishing response bodies or tokens.

[Ticket lifecycle run summary](screenshots/postman-ticket-results.png)

## 5. Client API tests

Run `npm.cmd --prefix client test` from the project root. Node's test runner
exercises the Axios client without a running server. Three tests cover token
format, public versus private request headers and expiration handling.
Only HTTP 401 triggers session expiration. HTTP 403 and 500 remain available
to the caller for error handling.

## 6. Browser checks

Use the [local demo](../README.md#local-demo) and separate sessions for each role.

- Sign in as the agent. Open `/tickets/new` directly and check that the ticket list opens instead.
- Sign in as the customer, refresh the dashboard and check that the session survives. Sign out and verify that the dashboard redirects to sign-in.

- Check that switching between an internal note and a public reply preserves two independent drafts.
- Send more than ten public replies. Confirm that the latest reply appears and that Previous and Next work.
- Check the customer activity and conversation after an agent adds a note. Neither view should show the note.
- Reopen, resolve again and close the ticket. Check the Closed count and filter by category.
- Open a filtered ticket and use Back to tickets. Confirm that the filters remain selected.
