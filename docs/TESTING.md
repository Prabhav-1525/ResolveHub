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

### Known Limitations

- The health endpoint checks Mongoose connection state.
- Database CRUD operations have not yet been tested.
- Authentication and authorization are pending.
- Persistent automated regression tests are pending.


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