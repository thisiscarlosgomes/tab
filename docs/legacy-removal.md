# One supported application

Tab's supported product is `/app`: rooms, plans, shared expense records, personal and room agents, activity, and the obligations wallet. The root URL redirects there. Privacy and terms pages remain available.

Removed legacy surfaces include transfers, delegated financial agents, crypto portfolio and yield, jackpots, game rooms, payment links, drops/claims, old bill splits, legacy social profile sync, associated maintenance scripts, and unused UI/provider modules. Their HTTP routes no longer exist. Old financial IDs are not redirected into the new data model.

The global client no longer creates wallets, syncs legacy profiles, or mounts send/scan drawers. X authentication and permission-token persistence remain because room invitations use friend lookup. The existing provider/model selection and scoped agent permissions remain unchanged.

Mongo connection startup now connects only. Each supported feature initializes its own required indexes; X indexes initialize only for X operations. No database documents, indexes, credentials, wallets, or balances were deleted or migrated. Historical records require a separate archival/access plan if needed. Git history retains removed code.

Production entry points are `/api/dinner/*`, `/api/queues/room-agent`, and `/api/twitter/oauth`. Retired financial API URLs return 404. The npm lockfile is authoritative; the obsolete Bun lockfile was removed.

Validate with `npm run verify:dinner`, `npm run build`, and production checks for root redirect, chat/rooms/wallet/activity, unauthenticated API rejection, and retired API 404s. Recheck `Server-Timing` and slow-response logs after deployment before claiming a startup speedup.
