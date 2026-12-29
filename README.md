# ProdDown

[**Launch the live demo**](https://proddown.onrender.com) · [Local setup](#local-setup) · [Sarvam integrations](#sarvam-integrations)

**Sarvam Year-End Hackathon · Learn a New Skill**

A shopper sees ₹899 on the product page and ₹699 at checkout. Your manager wants an update. Can you stop the pricing errors without overloading the catalog?

ProdDown is an incident simulator for students and engineers. Pick a role, investigate a growing outage with four AI teammates, test a fix and explain the recovery. All nine scenarios use fictional records and simulated services.

## Try it in two minutes

1. Open [proddown.onrender.com](https://proddown.onrender.com). You can start as a guest. Allow a moment for the free server to wake up.
2. Select **Backend developer** and **Stale product prices**, then **Start simulation**.
3. Pick a team language from the globe menu. Select **Join call**, then **Hands-free**, and allow microphone access. Ask “Priya, which two prices did customers see?” or “Ananya, run the tests.” Text chat also works.
4. Open **Response** and use the 4× clock to see checkout escalate. Try the temporary cache bypass and check its cost.
5. In **Patch lab**, run the six tests, change the invalidation policy to `changedKey` and rerun the suite. Open **Report** to dictate a debrief and export your results.

The public demo uses shared Sarvam credits and request limits. Use fictional data. Guest progress stays in your browser. The free host can reset synchronized practice accounts when the service restarts, so export any reports you want to keep.

## Languages

The team supports **10 Indian languages plus English** for conversations, spoken replies and translation.

| Language | Menu label | Language | Menu label |
| --- | --- | --- | --- |
| Hindi | हिन्दी | Bengali | বাংলা |
| Tamil | தமிழ் | Telugu | తెలుగు |
| Kannada | ಕನ್ನಡ | Malayalam | മലയാളം |
| Marathi | मराठी | Gujarati | ગુજરાતી |
| Punjabi | ਪੰਜਾਬੀ | Odia | ଓଡ଼ିଆ |

Change the team language from the dashboard or during a simulation. The selected language guides speech recognition and new replies. Existing messages keep their original language. The **Evidence** panel has a separate customer language for translating English drafts. The interface and engineering controls remain in English.

## Local setup

Install Git, Node.js 24 and npm. Run these commands in a terminal.

```sh
git clone https://github.com/Karthikeyan1508/prod-down.git
cd prod-down
npm ci
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). On Windows, you can also open `Start ProdDown.cmd` after cloning. To verify the server, open [the status endpoint](http://127.0.0.1:4173/api/status). It returns `{"configured":false}` without an API key. Stop the server with Ctrl+C. Use `npm run dev` for live editing and rebuild after source changes.

### Enable live Sarvam features locally

1. Copy `.env.example` to `.env.local` in the project root. On Windows use `Copy-Item .env.example .env.local`. On macOS or Linux use `cp .env.example .env.local`.
2. Set `SARVAM_API_KEY` in that file to your own key, leave the port at 4173 and restart with `npm start`. An existing environment variable takes precedence. Keep the key server-side and out of Git.
3. Check that `/api/status` returns `{"configured":true}`. Test a live reply from the war room. Microphone access requires localhost or HTTPS.

For expressive voices, set `SARVAM_TTS_MODEL` to the model ID from your private Sarvam access instructions, then restart the server. Leave it blank to use the standard voices. Keep the ID in server settings and out of Git. If access expires, ProdDown switches to the standard voices automatically.

Without a key, you can replay every incident, examine evidence, edit policies and handlers, run checks and export reports. Chat uses labeled local hints. English debriefs have a limited keyword fallback. Live voice, translation, AI planning, Prism and OCR require the service.

## Try the two incident paths

1. Choose **Backend developer** and **Stale product prices**. Join the call and enable **Hands-free**. Ask Priya which two prices shoppers saw. Ask Ananya to run the tests. Switch languages mid-call to practice a multilingual handoff.
2. Let checkout escalate, then open **Response**. Try the temporary cache bypass and check its cost. Replay the failing workload, change the invalidation policy in **Patch lab** and rerun the checks. Explain the fix in **Report** and export the review.
3. Switch to **Database engineer** and **Seat double booking**. Scan the two fictional tickets in **Evidence**, translate the complaint and follow a booking back to its replay. Fix the race in the JavaScript handler and investigate who receives a confirmation email.
4. Open **My sessions** to resume either run. **Insights** shows your incident history, response times and suggested next exercise.

## Choose a simulation

Select a role on the dashboard to see related incidents first. Backend developers trace requests, database engineers check persistent state, site reliability engineers investigate recovery and data engineers reconcile events. Each incident has a mission for each of the four roles. The role also sets the opening inspector and the context for the incident team. All nine cases are available to every role.

| Level | Incidents | Practice |
| --- | --- | --- |
| Beginner | Stale product prices, Order history timeout, Image worker crashes | Isolate one policy decision with a visible clue. |
| Intermediate | Duplicate card charges, Seat double booking, Connection pool exhaustion | Combine multiple decisions and verify interactions. |
| Advanced | Duplicate shipments, Missing daily revenue, Cascading gateway failure | Handle crashes, delayed events, replays and capacity limits. |

Search by incident number, service or topic. Filter by difficulty and use the bookmark in the preview to save a case. Estimated durations are for planning. The session timer begins when you choose **Start simulation**. **My sessions** keeps one run for each incident and role in this browser. Use the profile during a simulation to restart that run. The sun and moon switch between light and dark modes.

1. In **Simulator**, choose a workload and inspect the failing result. Rewind, play or step through events. Space toggles playback. The left and right arrows step between events when the page has focus. Select a service on the map to inspect its state.
2. In **Evidence**, compare the two records and follow their links to the replay. In the booking exercise you can also scan synthetic ticket PDFs and trace booking IDs to writes. Translate the customer complaint or rehearse a reply.
3. In the **War room**, pick a teammate and select any of the 11 team languages. Join a call for spoken replies. Choose **Hands-free** once to enable automatic speech detection. You can also start and stop a single recording, capped at 25 seconds. Outside a call the transcript stays editable. Microphone capture needs localhost or HTTPS and browser permission.
4. In **Patch lab**, run the baseline. Change settings directly or edit JSON, run the tests and inspect a failing workload. Compare the original and patched traces. The booking exercise uses a constrained JavaScript editor with example patches.
5. In **Report**, type or dictate your diagnosis, request feedback and export your report as Markdown. Passing the booking checks and completing the assessment unlocks a follow-up exercise about duplicate confirmation emails.

## Work with the incident team

Use **I’m on it** to take ownership. Click any of the three monitoring cards to inspect the 15 simulated minutes leading up to the page and share the alert value with the team. **Live readings** adds a sample every five simulated seconds. **Detection history** keeps the initial snapshot for comparison. A warning beside System map jumps to the first flagged event in a failing trace.

Meera coordinates the response, Priya shares customer evidence, Arjun helps with the trace and Ananya compares the latest regression run to the previous one. **Replay failure** jumps to the failed workload while that patch is still current. **Post update** shares a summary inside the simulated channel. Open the history icon beside the clock to review the incident timeline. It is included in the Markdown export.

Open **Response** to change the pace between 1× and 4×. The simulation clock pauses when the tab is hidden. Impact accumulates, the incident escalates and a dependent service becomes affected. Each incident has its own temporary mitigation and trade-off. A failing local test has no impact on the simulated service. After a failed run, you can deliberately try a risky 5% canary, roll it back yourself or wait for the 20-second guard. Passing the suite restores normal traffic. The booking exercise still requires a follow-up on email delivery.

**Team investigations** lets you assign read-only checks, pause automatic investigation or use local planning. With a key, planning is on by default. Sarvam chooses from available simulated findings and suggests a question and a colleague to cross-check the lead. A finding can trigger one follow-up. Automatic investigations stop at twelve recorded tasks per run. You can still request individual checks. The server receives case context, recent activity, previous findings and candidate results. Model failures use a labeled local investigation. Impact alerts and immediate reactions to your actions follow case-specific rules.

In a call, enable **Hands-free** to activate the microphone. A local audio worklet buffers a short lead-in and sends a WAV turn to Sarvam after about 800 ms of silence or 24 seconds of speech. Audio is processed a turn at a time. A sufficiently loud interruption stops playback. Use headphones to reduce echo. Mute, leave the call, switch away from the tab or open Report to stop continuous microphone capture. For example, ask “Arjun, which price did the shopper see?” or say “Ananya, run the tests.” Named assignments run the chosen read-only check locally without waiting for an AI planning request. Release controls are manual.

 Direct questions use Sarvam with the selected role, visible replay, recent activity, validated policy settings, team messages and test outcome. New automatic updates use translation when an Indian language other than English is selected. The call reads team updates aloud after you join. No microphone input is recorded until you start it. Closing the call cancels pending speech. Without a key, the local reactions and tests still work.

## Practice and sync

**Insights** uses the latest saved run for each case and role. Time metrics use the simulated clock. Acknowledgement averages include acknowledged runs. Resolution averages include resolved runs. The skill summary uses only assessments that match the current explanation. Incomplete incidents and explanations inform the next recommendation.

Guest work stays in local storage. To sync, open the dashboard profile, expand **Sync across browsers** and create a practice account. Copying guest sessions is optional. Accounts sync with the same Node server, so two browsers on this machine can share a login. The default server only accepts local connections. No cloud account or external database is needed. The optional database is `.data/practice.sqlite`. Keep it private. Passphrases use salted scrypt verifiers. The per-tab session token expires after seven days. Practice data includes messages, solutions and extracted text. Sign out before sharing a browser.

While signed in, edits are buffered in tab storage and sync about every twelve seconds and on return to the dashboard. Check **Sync now** before closing the tab. Separate sessions merge automatically. If two browsers edited the same item, choose which edits to keep from your profile. Each run is a single item. No password recovery or email registration is provided.

## How the simulations work

The eight policy exercises run 52 deterministic workloads in `src/workloads.mjs`. The engine calculates outcomes such as capture counts, retained memory, elapsed time and published totals. It compares those outcomes with acceptance rules. Each workload produces a trace for the replay. The scenarios, service times and records are synthetic teaching models. Passing a suite establishes behavior only for the modeled workloads.

The model schedules two requests. Each has a read or preparation phase followed by a write attempt. Six interleavings preserve the per-request order. The original handler passes AABB and BBAA. Both requests observe an available seat in the other four orders. A conditional insert, modeled by `db.insertUnique`, can claim the seat once. Booking validation requires exactly one saved ticket and one successful response for that same person. The follow-up also requires exactly one matching email.

The Acorn interpreter in `src/engine.mjs` accepts a constrained JavaScript grammar. It has no network, filesystem, arbitrary host function calls or loop execution. Results describe the six schedules of this model. They do not prove safety under every real database isolation level. The editor uses CodeMirror. The front end uses React and TypeScript with Vite. The Node/Express server serves the built app and the Sarvam endpoints.

## Sarvam integrations

| Product | Function |
| --- | --- |
| Saaras v4 | Code-mixed microphone transcription for chat and debriefs |
| Sarvam 105B Conversations | Role-specific questions and guidance based on the current session |
| Sarvam's latest TTS model | Four AI teammates speak in the selected language. Escalations sound urgent and confirmed fixes bring relief. |
| Document AI | Asynchronous PDF and image parsing, with field matching performed locally |
| Mayura v1 | Complaint, team message and customer draft translation |
| Prism | Five rubric scores for the explanation. The simulator checks the code separately. |

The opening messages are scripted. All passengers and records are fictional. The live impact model is synthetic. Calls support automatic or manual turns. The interface is in English. Language selection controls AI replies and translation. Sample values are shown until a scan succeeds. Uploaded files are limited to 6 MB and are forwarded in memory. Use synthetic data. AI requests send the relevant content to Sarvam and may consume credits. Guest progress, messages and extracted text stay in local storage until reset. No customer messages are sent.

## Checks

- `npm test` runs offline engine and server tests, including all available policy combinations.
- With the production server running and Chrome installed, `npm run test:ui` exercises both themes, navigation, receipts, both patches, the assessment interface with a stubbed score, reload, export and reset. It also runs `npm run test:library` for dashboard navigation, search, bookmarks, difficulty, role isolation, all eight policy exercises and session history. Screenshots are in `.data/review`.
- `npm run test:room` checks the incident channel, sharing a signal, a failed replay, recovery, saved messages, a restart and mobile layouts with a stubbed direct reply.
- `npm run test:languages` checks live speech, transcription, translation and teammate replies across all 11 languages on a configured server. Use `npm run test:languages -- te-IN od-IN` for a smaller run. Set `CHECK_EXPRESSIVE=1` to fail the check if a voice uses the standard fallback. These checks consume Sarvam credits.
- `npm run test:live` checks the six Sarvam products. `npm run test:voice` feeds generated speech to a disposable Chromium profile and checks the browser flow, including the Kannada greeting and the QA response to a failed run. Both call real services and can use credits.
- `npm run test:bridge` covers assignment, escalation, mitigation, rollback, practice insights and two-browser account sync. Start an isolated server with `PRODDOWN_TEST_MEMORY=1` for this test so temporary accounts are discarded when that server stops.
- `npm run test:handsfree` uses generated speech in a fake microphone and real Sarvam requests to verify automatic voice turns, a spoken QA assignment and hang-up. This consumes credits.
- `npm run format` formats the application and tests.

## Hosting

The default server listens on loopback. For a local container, build with `docker build -t prod-down .` and run with `docker run --rm -p 127.0.0.1:4173:4173 --env-file .env.local prod-down`. In managed hosting, set `HOST_BIND=0.0.0.0`, the platform's `PORT`, and `PUBLIC_HOST` to the exact hostname without scheme or port. Inject the key through a secret manager. The hosted demo has a shared server key and a global request limit. Practice login protects saved sessions only. For sustained public use, add per-user quotas, restrict access to the AI endpoints and configure persistent storage.
