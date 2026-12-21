# ResolveHub

ResolveHub is an IT help desk built with MongoDB, Express, React and Node.js.
A customer can report a problem, follow the conversation and decide whether
the fix worked. Support staff can record private troubleshooting notes in the
same ticket without showing them to the customer.

**[Watch or download the demo](https://raw.githubusercontent.com/Prabhav-1525/ResolveHub/main/docs/demo/ResolveHub-Demo.mp4)** · 2:12 · 1080p MP4 · On-screen captions

Follow a Wi-Fi ticket from the first report to closure. See how an administrator assigns it,
how an agent keeps troubleshooting notes private, and how the customer confirms the fix.

[Try the local demo](#local-demo) | [API reference](docs/API.md) | [Tests](docs/TESTING.md) | [Code0 development notes](docs/CODE0_USAGE.md)

![Administrator dashboard showing eight sample tickets by status and priority](docs/screenshots/dashboard-demo.png)

## What each person can do

| Role | Visible tickets | Main actions |
| --- | --- | --- |
| Customer | Their own | Create tickets, send replies, reopen or accept a resolution |
| Agent | Currently assigned to them | Start work, reply, write internal notes and submit resolution notes |
| Administrator | All tickets except deleted ones | Assign or reassign agents, change priority and manage status |

Search by title or ticket number, combine filters for category, priority and status,
or select a dashboard count to open its matching tickets. Each dashboard uses the
same access rules as its ticket list. The seven-day chart uses India time.

## Local demo

Use Node.js 24, npm and Git. These commands use Windows PowerShell. On macOS or Linux,
use `npm` in place of `npm.cmd`. Both packages have their own lockfile.

```powershell
git clone https://github.com/Prabhav-1525/ResolveHub.git
cd ResolveHub
npm.cmd --prefix server ci
npm.cmd --prefix client ci
```

Start the temporary API from the repository root in the first terminal.

```powershell
npm.cmd --prefix server run demo
```

Wait for "Postman ready". The first run can take longer while
`mongodb-memory-server` downloads a MongoDB binary. It runs a real, temporary
single-node replica set and creates sample accounts. No Atlas setup or
environment files are needed for the demo.

Open another terminal at the repository root and run the client.

```powershell
npm.cmd --prefix client run demo
```

Open [the demo](http://127.0.0.1:5174). The demo UI proxies requests to
`127.0.0.1:5051`. The public fixture password is `DisposableFixture48!` for the
following **local test accounts only**. Never reuse it for persistent accounts.

| Customer | Agent | Administrator | Second customer |
| --- | --- | --- | --- |
| owner@resolvehub.test | agent@resolvehub.test | admin@resolvehub.test | other@resolvehub.test |

### Walk through one ticket

The demo starts with an empty queue. The dashboard screenshot above uses sample tickets.
Sign out between roles or use separate browser profiles. Refresh the ticket after
another person makes a change.

1. As the customer, create a network ticket and note its number.
2. As the administrator, assign it to the agent and set its priority to Critical.
3. As the agent, select **Start work**, add an internal note, send a public reply and submit a resolution.
4. As the customer, check that the reply is visible and the staff note is absent from both tabs. Reopen the ticket to request more work or select **Accept and close** to make the thread read-only.

Press Enter in the API terminal to discard the demo data. Stop Vite with Ctrl+C.
For the Postman collection, restart the temporary API first so the dashboard checks
begin with an empty database.

[Assignment](docs/screenshots/admin-ticket-assignment.png) |
[Agent conversation](docs/screenshots/agent-ticket-conversation.png) |
[Customer view](docs/screenshots/customer-ticket-privacy.png) |
[Resolution](docs/screenshots/ticket-resolved.png) |
[Closed ticket](docs/screenshots/ticket-closed.png)

## Persistent development setup

Use MongoDB Atlas or a local replica set. Ticket changes and their activity
entries use transactions, so a standalone MongoDB server will not work for these writes.

1. Install both packages as shown above. For Atlas, allow your current IP and give a database user read/write access to `resolvehub`.
2. Copy `server/.env.example` to `server/.env` if the file does not exist. Set the values below. Keep credentials out of Git.
3. To create staff accounts on your own database, follow the optional seed instructions before testing staff workflows.

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Connection string with the database path `/resolvehub` before any query parameters |
| `JWT_SECRET` | A new random signing secret. Generate one with the command below. |
| `JWT_EXPIRES_IN` | Token lifetime, for example `1d` |
| `CLIENT_URL` | `http://localhost:5173` |
| `PORT` | `5000`, the target of the normal Vite development proxy |
| `NODE_ENV` | `development` |

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

**Optional staff seed.** Create a private `server/.env.seed` with
`ADMIN_PASSWORD` and `AGENT_PASSWORD` on separate lines using `KEY=value` syntax.
Use different passwords, each at least eight characters and at most 72 UTF-8 bytes.
Run `npm.cmd --prefix server run seed`. The seed script requires the exact database
path `/resolvehub`. It creates `admin@example.com` and `agent@example.com` if missing
and stops on conflicting accounts. Public registration only creates customers.

Start each service in a separate terminal from the repository root.

```powershell
npm.cmd --prefix server run dev
```

```powershell
npm.cmd --prefix client run dev
```

Check [API health](http://localhost:5000/api/health), then open
[ResolveHub](http://localhost:5173) to register and sign in.

## How it works

- **Client** uses React, React Router, Axios, Vite, Tailwind CSS and custom CSS. Pages render forms, lists and dashboards. The API client attaches the bearer token and handles expired sessions.
- **API** uses Express routes, middleware, controllers and services. Zod validates input. The server checks the authenticated account's role and ticket access before reading or changing documents.
- **Storage** uses Mongoose models for users, tickets, comments, activity events and a ticket counter. An atomic increment assigns a reference such as `RH-1001`. Internal notes are filtered before calculating page counts.
- **Workflow** moves from Open to In progress to Resolved. The customer or an administrator can reopen a resolved ticket or close it permanently. Ticket changes and their history entries commit together.

## Verification

Run from the repository root.

```powershell
npm.cmd --prefix server test
npm.cmd --prefix client test
npm.cmd --prefix client run lint
npm.cmd --prefix client run build
```

The server test command prepares the MongoDB executable before starting Vitest.
The first run needs network access if the executable is missing. Later runs reuse
the cached copy. See [test setup](docs/TESTING.md#3-backend-regression-suite) for troubleshooting.

There are 77 backend tests and three client API tests. The [testing guide](docs/TESTING.md)
also covers the Postman collections for authentication and the ticket lifecycle.

## Known limitations

- Dashboard and ticket data update on navigation or refresh. There are no live push notifications.
- A tab keeps its bearer token in session storage. A script running in the same origin could read it. Signing out clears it locally. There is no server-side revocation. A production deployment should revisit session storage and CSRF protection together.
- Login rate limits are in memory. Multiple API instances would need shared counters.
- The ticket counter is allocated before the transaction, so a failed creation may leave a gap.
- Ticket editing and admin soft deletion are available through the API only. The local demo resets on shutdown.

## AI-assisted development

I used the Code0 VS Code extension for four development tasks.

| Task | Code0 contribution | Verification and result |
| --- | --- | --- |
| Project planning | Reviewed the initial packages and proposed models and access rules | Compared the plan with the dependencies and chose admin-controlled assignment and soft deletion. |
| Database startup | Drafted the connection and Express startup code | Checked startup, the health response and authentication writes after correcting the database name. |
| Error handling | Drafted the Express error middleware | Corrected the duplicate 404 handling and JSON parser checks. Regression tests cover 404, 400 and 413 responses. |
| Session and ticket access review | Flagged token handling, permissions and pagination for review | Added client checks for malformed tokens and explicit creation roles. Confirmed the existing server guards and pagination tests. |

[Code0 activities and evidence](docs/CODE0_USAGE.md) |
[API reference](docs/API.md) |
[Testing guide](docs/TESTING.md)
