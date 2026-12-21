# ResolveHub API

The local base URL is `http://localhost:5000/api`. Send JSON bodies with
`Content-Type: application/json`. Use `Authorization: Bearer <token>` on protected requests.
Use each ticket's MongoDB `_id` in URL paths. The display number (for example, `RH-1001`) is searchable.

## Authentication

| Method and path | Access | Request and result |
| --- | --- | --- |
| GET `/health` | Public | Reports the database connection state. Returns 503 when disconnected. |
| POST `/auth/register` | Public | Send `name`, `email` and `password`. Returns 201 and the new user. Public registration always assigns the user role. |
| POST `/auth/login` | Public | Send `email` and `password`. Returns the user and a signed access token. |
| GET `/auth/me` | Signed in | Returns the current user's profile. |

Registration allows five requests per IP in 15 minutes. Login allows ten failed requests in that window.
The current counters are in memory and reset when the server process restarts.

## Tickets

Users can see their own tickets, agents can see tickets assigned to them, and admins can see all active tickets.
The same restrictions apply to list totals and detail requests. A deleted ticket is hidden from all three views.

| Method and path | Access | Request and result |
| --- | --- | --- |
| POST `/tickets` | User or admin | Send `title`, `description`, `category` and optional `priority`. Returns 201 with `ticket`. |
| GET `/tickets` | Signed in | Returns `tickets` and `pagination` with page, limit, total and pages. |
| GET `/tickets/:id` | Signed in | Returns a visible ticket. |
| PATCH `/tickets/:id` | Owner or admin | Edit one or more of `title`, `description` and `category` while open. |
| DELETE `/tickets/:id` | Admin | Marks the ticket deleted and retains its history. |
| GET `/users/agents` | Admin | Lists active agents with `_id`, `name` and `email`. |
| PATCH `/tickets/:id/assign` | Admin | Send `{"assignedTo":"<agent _id>"}` to assign or reassign an open or in-progress ticket. |
| PATCH `/tickets/:id/priority` | Admin | Send `{"priority":"critical"}` on a ticket that is not closed. |
| PATCH `/tickets/:id/status` | See below | Send `status` and include `resolutionNotes` only when resolving. |

List filters include `search` (literal title or ticket number), `priority`, `category` and `status`.
Pagination starts at page 1 and defaults to 10 tickets per page, with a maximum of 100.
Categories are `hardware`, `software`, `network`, `account` and `other`.
Priorities are `low`, `medium` (default), `high` and `critical`.

## Assignment and resolution

Assignment leaves the ticket open until someone starts work. Reassignment transfers agent access immediately.

| From | To | Who can do it | Required condition |
| --- | --- | --- | --- |
| open | in_progress | Assigned agent or admin | Ticket has an assignee |
| in_progress | resolved | Assigned agent or admin | Nonblank resolution notes |
| resolved | in_progress | Owner or admin | Reopen with the existing assignment |
| resolved | closed | Owner or admin | Accept the resolution |

Reopening clears `resolvedAt` and keeps the previous notes until the next resolution.
Closed tickets have no outgoing status transitions.

Example resolution request for `PATCH /tickets/:id/status`

```json
{
  "status": "resolved",
  "resolutionNotes": "Replaced the damaged cable and verified connectivity."
}
```

## Comments and activity

The following routes use the ticket's MongoDB ID. The owner, assigned agent and admins can read the thread.
A missing, deleted or inaccessible ticket returns 404. Reassignment transfers staff access to the new agent.

| Method and path | Use |
| --- | --- |
| POST `/tickets/:id/comments` | Add a public comment or an internal note. Returns 201 and `comment`. |
| GET `/tickets/:id/comments` | Read `comments`, including author ID, name and role. |
| GET `/tickets/:id/activity` | Read `activity`, including actor ID, name, role and change details. |

Send `{"body":"The printer works again."}` for a public reply. Bodies must contain 1 to 3,000
characters after trimming. Only assigned agents and admins can send `"isInternal":true`.
An internal note is hidden from the user's thread, timeline and pagination counts. Its text stays
in the comment document. The activity entry records the action only.

Both GET routes return a `pagination` object with page, limit, total and pages. Results are oldest first.
Use `?page=1&limit=10` to page through them. The maximum limit is 100.
Use `?page=latest` for the last page visible to the signed-in account. The response
still gives a numeric page. An empty thread returns page 1 with zero pages.
Closed tickets retain their history but reject new comments with 409.

## Dashboard

Both GET routes require a bearer token. The server uses the authenticated account to select
the same non-deleted tickets as the ticket list. Users see their own tickets, agents see their
current assignments, and admins see all non-deleted tickets. Counts include resolved and closed
tickets unless otherwise specified. Both responses send `Cache-Control: no-store`.

### GET `/dashboard/stats`

The response contains `success` and `stats`. No query parameters are needed.

| Field | Meaning |
| --- | --- |
| `total` | Number of tickets visible now |
| `byStatus` | Counts for open, in_progress, resolved and closed |
| `byPriority` | Counts for low, medium, high and critical |
| `byCategory` | Counts for each category, including categories with zero tickets |
| `activeCritical` | Critical tickets that are open or in progress |
| `createdLast7Days` | Seven objects with date (YYYY-MM-DD) and count, oldest first |
| `timeZone` | Asia/Kolkata |

The chart covers today and the previous six calendar days in India. It uses the creation
date of each currently visible ticket, so reassignment can change an agent's chart.
Days without tickets have a count of zero.

### GET `/dashboard/activity?limit=10`

The response contains `success` and an `activity` array, newest first. The optional limit
is an integer from 1 to 50, defaulting to 10. Each event includes its timestamp, action,
previous and new values, ticket ID, number and title, and the actor's ID, name and role.
The actor is null if that account no longer exists. The feed excludes comment text.
Users cannot see internal-note events. Filters are applied before the limit.

## Errors and storage

Errors include `success: false` and a `message`. Validation failures may include an `errors` array.
A 400 indicates invalid data, 401 invalid or missing authentication, 403 a disallowed action,
404 a missing or inaccessible record, 409 a conflict, and 429 a rate limit.

Use Atlas or a replica set for ticket writes. Ticket changes and their activity entries commit
together. A failed creation can leave a gap in ticket numbering.
