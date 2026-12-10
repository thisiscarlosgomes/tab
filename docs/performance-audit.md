# Performance audit — December 7, 2026

## Verified changes

| Finding | Change | Evidence |
| --- | --- | --- |
| Every route creates a PlanService that immediately checks indexes, including non-plan endpoints | Lazy, shared per-database index readiness; failed initialization remains retryable | 20 plan requests: 20 createIndexes commands before, 1 after. Constructing unused services performs no database work. |
| Private proposal queries filter by userId and sort by createdAt, but only runKey was indexed | Compound userId / createdAt indexes for both expense and plan proposals | Disposable dataset: 2,020 documents examined before for expense proposals; 20 after for both collections, with 20 owner-only results. This is scan work, not wall-clock page speed. |
| Home imports the full plan editor to render plan summaries | Extract PlanAttention into an independent client module | Production build: Today, Rooms and Activity first-load JavaScript fell from 662 KB to 609 KB (53 KB, about 8%). No plan UI behavior changes. |
| Today separately loads rooms, plans and reminders | One dashboard endpoint shares the authorized room snapshot and isolates optional section failures | Integration check: 3 authentication checks / 2 room reads becomes 1 / 1. UI verifies one load and refresh after reminder dismissal. |
| Personal chat polling retransmits the full conversation | Owner-scoped last-message cursor; server slices newer messages and replaces history when the anchor is missing | Disposable 300-message history, no proposals: 652,248-byte full response versus 256-byte one-message delta. Unchanged histories return no messages; proposal lists still refresh in full. |
| Chat refresh checks publication through sequential full-room reads | One fresh membership-scoped query projects only publication identifiers | Disposable 22-room check: 22 reads / 4,433,373 response bytes before; 1 read / 1,661 bytes after. Missing rooms, removed members, stale revisions, cross-room references and human-message lookalikes remain excluded. |
| Personal reply generation loads the UI session, including unused proposal lists and publication visibility | Read only owner-scoped conversation history when assembling model context | Disposable Mongo test verifies no proposal reads during greeting generation, 25-message context from 30 messages, owner isolation, persisted reply and retry deduplication. Removes two proposal queries plus any publication lookup from context preparation; no model-latency claim. |
| Root providers return null before hydration, leaving initial app HTML blank | Render the public frame and accessible loading skeleton before mounting auth | Before: production HTML has no main or loading status. After: six local production routes contain both without executing scripts; signed-out hydration shows the login page without console errors. This improves initial feedback, not authentication or data latency. |
| Reply validity checks sequentially fetch full session and run documents | Run independent owner/source and lease existence reads concurrently, projecting only IDs | Existing clear-during-generation, superseded-run, owner-isolation and retry tests remain the correctness gate. Saves one sequential database round trip per private validity check; writes remain ordered and conditional. Live wall-clock impact must be sampled separately. |
| Room context loading repeats validity checks, serializes independent reads, and calculates room facts twice | Delegate validity checking to readRoom, overlap proposal and receipt-draft reads, and reuse the calculated facts | Membership and publication checks remain fresh. No cross-call cache is introduced. Removes one duplicate validity check from room readContext and overlaps independent database work; no whole-app speed claim. |
| Plan attention repeatedly scans rooms to find each plan's room name | Build one room-name map | Linear lookup preparation rather than repeated room scans. |

Tests cover concurrent initialization, failed initialization recovery, retained unique indexes, bounded query work and owner isolation. Existing permission, financial mutation, chat ordering, and plan consent tests remain required.

## Remaining priorities

1. Personal history polling is now incremental. Proposal lists still refresh in full; consider independent proposal revisions if measurements justify the extra invalidation complexity. Initial history remains a full read (bounded to 400 messages).
2. Publication checks are now batched (see above). Monitor query time on rooms approaching the history limit; Mongo still evaluates the relevant message arrays internally.
3. Today now uses one dashboard request. Measure whole-page readiness and optional section latency; rooms remain required, while plan/reminder errors are represented independently.
4. The public loading shell now renders before hydration. Authenticated content still waits for Privy and identity loading; Privy dominates common client JavaScript. Measure route-specific auth loading without breaking OAuth grants or existing sessions.
5. Removed unused QueryClientProvider, SkeletonTheme, skeleton CSS and their direct dependencies. Production build rounded JavaScript sizes remained unchanged; no bundle-speed claim for this cleanup.
6. Agent response time includes routing, model generation, tool reads, and persistence. Profile each phase before changing models or removing safeguards.

## Measurement limits

Neither query scan ratios nor index command counts imply a 10× whole-app speedup. Compare authenticated navigation, first useful data, first response delta, and completed reply separately. Control dataset size, deployment region, warm/cold state, and network conditions. Use request timing headers and production slow-response logs; keep messages, tokens and account identifiers out of diagnostic payloads.

## Agent phase diagnostics

`Dinner agent timing` records one live reply attempt using a monotonic clock: context/history and lease acquisition, routing, preparation (including notes and local actions), generationWithTools, persistence, total, and optional firstDelta. First delta means the server emitted text to its callback, not confirmed browser receipt. Room burst grouping/quiet time occurs before this attempt and is excluded. Generation includes tool execution and provider time; it is not a pure model benchmark. Reused replies may only record context. Outcome `returned` means the method returned; it does not independently prove delivery. Failed attempts record elapsed work too.

Logs contain only the fixed scope/outcome values and numeric durations, never messages, account/room IDs, tool inputs, or exception details. Logging errors cannot fail a saved reply. Request timings continue to cover service startup, authentication and identity separately.

Runner capability timings add `capabilityCalls`, `capabilityWall` (union of overlapping application calls, including failed calls and tool audit writes), and `generationOther` (generationWithTools minus capabilityWall). These cover runner-invoked application capabilities, not provider-side tools or burst classification. The remainder includes provider/network wait and local orchestration; it is not pure model compute. The original text callback remains synchronous and unwrapped.

## December 8 correctness finding

Live read-only verification found a zero-balance room with an unconfirmed $2 bill incorrectly described as having no bills awaiting confirmation. Private initial context contained balances but no draft status. Reuse the already loaded financial snapshot to include saved-bill counts and at most ten draft summaries, with an explicit truncation flag. Draft details are included only for current members; former members retain the existing obligation-only context. Counts exclude unsaved proposals and the context directs the agent to read_room for those. This adds no database query.

## December 8 follow-up

Exact private room-list requests now use the existing authorized summary query instead of loading financial records. “Which rooms am I in?” joins the existing explicit room-list commands; compound, negative, and recommendation questions still fall through to normal interpretation. No model change or cross-request cache was introduced. Regression checks forbid financial reads on this path and preserve fallback for broader requests.

A preceding production room lookup through generation took 3,456 ms within the reply service: first delta 2,600 ms, generation with tools 2,926 ms, capability wall time 352 ms. This is one observation, not a percentile or controlled before/after comparison.

At a verified 390px viewport, an old private plan suggestion below the composer squeezed the conversation. Plan suggestions now join the chronological scrolling thread, retaining full-list revision labels. Local mobile chat, navigation and Wallet checks showed no horizontal overflow or console errors. Keyboard behavior on physical devices remains untested.

## December 10 authenticated browser baseline

Production, existing signed-in account with two rooms, desktop in-app browser. Three warm samples per page, sequentially, no network or CPU throttling. Timed from issuing reload until a saved-data marker was visible; these wall-clock samples include browser-control overhead and are not Web Vitals or population percentiles. Browser resource timing is unavailable through the restricted evaluation surface, so no request-phase attribution is claimed.

| Page | Reload samples (ms) | Median (ms) | In-app navigation samples (ms) |
| --- | --- | --- | --- |
| Today | 2764, 2516, 2320 | 2516 | 1365, 1249, 1242 |
| Wallet | 2213, 2124, 2239 | 2213 | 1253, 1234, 1284 |
| Activity | 2187, 2230, 2242 | 2230 | 1182, 1156, 1244 |
| Rooms | 2403, 2113, 2139 | 2139 | Not sampled |
| Ask Tab saved history | 2132, 2671, 2459 | 2459 | Not sampled |

Readiness markers: Your rooms heading for Today/Rooms; Outside reports heading for Wallet; a saved expense activity link for Activity; a saved reply for Ask Tab. No messages or mutations were submitted. No console errors were captured. This measures history loading, not generated agent response latency.

The common reload penalty is consistent with shared startup work. Code inspection confirms DinnerShell waits for Privy, then /me, before mounting page data effects. In-app navigation retains the shell and avoids this startup sequence. This is a candidate for a route-aware authenticated bootstrap, not proof that auth alone accounts for the difference. Before changing it, measure server auth/identity/service phases and preserve account-switch isolation, failed-auth behavior, and fresh membership checks. No runtime change or 10× speedup is claimed for this baseline.

## December 10 reminder startup isolation

Production slow-response logs recorded one /me request at 1,169 ms (services 773, auth 213, identity 182) and a dashboard request at 1,210 ms (services 0, auth 15, identity 87). These are threshold-selected observations, not representative percentiles. They do not support attributing all latency to authentication.

Code inspection found reminders awaited the entire nine-collection agent index initialization. Reminder read/create/dismiss now share a dedicated retryable readiness promise; opening chat still initializes its required collections and reuses reminder readiness. No identity, permission or data cache was added. A disposable Mongo regression verifies ten concurrent reminder reads issue one index command, reminder-only lifecycle never initializes chat/bill indexes, owner isolation and creation retry behavior remain intact, and later chat initialization does not repeat the reminder index command. Dashboard integration and this regression pass, as do typecheck and lint. This reduces startup index work from nine collections to one for reminder-only use; it is not a ninefold page-speed claim.
