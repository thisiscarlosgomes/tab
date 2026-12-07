# Dinner performance diagnostics

Authenticated API responses expose `Server-Timing` durations in milliseconds:

- `services`: loading shared services and acquiring the database connection.
- `auth`: verifying the signed profile (including fallback verification when needed).
- `identity`: resolving the stable application identity in MongoDB.
- `response`: total time from route entry to creation of the response. This includes the other phases; do not add them together.

Requests taking at least 1000 ms emit `Dinner slow response` with only rounded numeric phase durations. Use the hosting request metadata to correlate the route. The diagnostic message contains no user identifiers, tokens, message contents, or URLs.

For streaming agent replies, `response` stops when the response becomes available (normally the first delta). It does not measure full generation, persistence completion, browser rendering, network transfer, or time before the route starts. For ordinary JSON it includes handling through response creation. Failed requests retain phase timings.

Use authenticated browser Network timing alongside these headers to distinguish client/auth readiness, request transfer, and server work. Compare repeated measurements for the same route and comparable data, and distinguish warm from cold requests. Public HTML TTFB alone does not measure signed-in page readiness.

Identity resolution uses one atomic find-and-update command on the normal warm path. The isolated integration test covers concurrent first sign-ins, stable identity, profile changes, account isolation, and database command count. This reduces two commands to one; it is not evidence of a 2× page speedup.
