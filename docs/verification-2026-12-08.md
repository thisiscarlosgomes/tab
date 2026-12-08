# December 8 verification

## Scope and environment

Production read-only checks used the signed-in account on usetab.app. All financial mutations and multi-person planning rehearsals used the local disposable Mongo database, synthetic identities, and real model calls. No payments or bookings were made. This is a bounded regression session, not a guarantee that every possible conversation or external payment flow works.

## Findings and fixes

- Private agent context omitted draft bills when balances were zero. The deployed fix includes counts and a bounded draft summary for current members. A live production retest correctly identified the existing $2 draft.
- The expense prompt incorrectly treated words in a display name as membership evidence. Current room member records now define the available participants. Private context includes those IDs only for current members, without another database query.
- The live fixture could not load agent skills from its working directory. A repository-relative skills symlink restores the production skill files. Scenario dates now move into the future; fixed synthetic persona constraints reject contradictory simulated decisions with a retryable error. Production consent rules are unchanged.
- Browser review caught a gap in the first planning test: conditional agreement preserved attendance but generated a duplicate suggestion and misleading confirmation wording. Conditional command clarification now reports persisted state without model generation. Regression checks cover response claims and proposal counts, not just plan revision.

## Verified journeys

- Production: Today, room list, Wallet, Activity, Settings, agent settings and recorded conversation report loaded. No browser console errors were observed in those navigations.
- Production Ask Tab: draft status answer and saved history checked.
- Disposable bill lifecycle: prepare $10 shared by five current members, save editable draft, rename through chat, cancel through chat, verify canceled state and zero obligations in Money.
- Bundled planning: changed terms invalidate prior consent and pending rejoin; fresh consent locks revised terms; budget conflict stays unconfirmed; only organizer finalizes; ambiguous messages preserve attendance; repeated requests apply once; empty attendance removes the lock; canceled plans reject rejoin; membership and expenses remain unchanged.

## Limits and next priorities

Follow-up: private saved-bill proposals now render a short message identifying the original proposal and linking to current Money details. Original amounts, shares and draft status are no longer presented as current. Unsaved proposals retain review controls; room cards still use the live room ledger. This adds no API or database reads. External payment settlement, fresh Privy account onboarding, and comprehensive mobile coverage are outside this session. Existing recorded conversation examples are not a live test runner.

No whole-app 10× speedup is claimed. The performance audit documents specific query and payload reductions. Controlled authenticated page-readiness and reply-latency measurements remain necessary.

## Final live replay

The strengthened nine-check bundle passed in room `02cc7563-8f91-411c-aa68-e03061d3b01e`. Reloading the browser showed both rehearsals canceled, preserved chat membership, accurate conditional clarification, and no duplicate proposal. No browser console errors were captured. The local room requires the disposable server to remain running; it is not a production room.

Responsive verification was attempted, but the browser viewport remained 1280 pixels despite the requested override; no mobile pass is claimed.

Final local gates: 290/290 automated tests, app typecheck and lint, fixture typecheck, production build, and production skill-asset trace all passed. The build used the existing local environment file without exposing its contents. Typecheck was rerun after the build to avoid concurrent regeneration of Next.js type files.

Follow-up validation: 291 automated tests passed. The final naming copy passed its focused regression; lint and production build passed. Live disposable browser check prepared Coffee check ($10 / five members), saved it, verified the compact link, canceled it through chat, and followed the link to the canceled bill with zero obligations. No browser console errors were captured. The first build failed from local disk exhaustion; clearing generated build caches allowed the clean rebuild to pass.

## Mobile plan editing follow-up

At 390px in the disposable browser, completed an incomplete agent proposal, saved a draft, changed its title and budget, reloaded, and returned to room chat. Saved values persisted, no horizontal overflow appeared, and no console errors were captured. Native date controls required the browser's native value-entry API; generic fill left them blank. The blank submission exposed unhelpful server validation text. The draft form now identifies the incomplete time option before sending it; a UI regression verifies no draft is created.

Fresh production read-only server samples (not end-to-end device timings or percentiles): room listing 692 ms; pending bills 777 ms; generated one-sentence explanation 2,595 ms, with first delta 1,906 ms. Replies were checked in the UI. Model generation with tools accounted for 2,077 ms of the explanation; app capability time within that phase was 260 ms. Physical phone keyboard and picker behavior remain outside these desktop viewport checks.

## Mobile consent follow-up

Using the disposable Carlos organizer at 390px: published availability options, saved a time/budget response, proposed final terms, confirmed personal attendance, and finalized only the one accepted participant. Four unanswered identities remained excluded. Changing the budget from $20 to $22 reset consent and disabled zero-attendee finalization. A decline survived reload; fresh acceptance allowed finalization; withdrawing the sole attendee returned the plan to confirming. The rehearsal was canceled at the end; no booking or payment occurred. No horizontal overflow or console errors were observed.

The browser uncovered a stale header: the plan's original $20 estimate remained above the current $22 confirmation details. The header now reads venue and budget from current proposed terms when present, with original fields as the pre-proposal fallback. A DOM regression changes both venue and budget and rejects the original values in the rendered plan. This session tested the organizer UI; earlier bundled agent and permission tests cover the separate participant/organizer boundaries.

## Participant mobile rejoin follow-up

A separate disposable fixture with Alice and Bob browser sessions verified participant availability at 390px, explicit final acceptance, automatic lock after unanimous acceptance, withdrawal preserving the other attendee, and persisted state after reload. The Plan UI lacked a rejoin request and organizer approval control despite existing server commands. Added controls using the existing versioned request_rejoin and approve_rejoins commands; pending participants remain excluded until organizer approval. Pending requests can also be withdrawn.

The live browser replay verified request → pending → organizer approval → restored attendance after reload, with no horizontal overflow or captured console errors. The rehearsal was canceled afterward. Six focused UI tests, typecheck, lint and production build passed. The previous full run passed 296 tests; the new regression is additional and the full suite was not rerun. The build emitted a disk-space cache warning but exited successfully; generated build cache was cleared.
