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