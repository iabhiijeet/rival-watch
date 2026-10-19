# Three-minute RivalWatch demo

Before presenting: run `npm --prefix backend install` and `npm --prefix frontend install`; copy the
project environment examples if needed, and keep `MOCK_CONTEXT=true`, `MOCK_LLM=true`,
`DEMO_MODE=true`. Run `npm --prefix backend run dev` and `npm --prefix frontend run dev`; open
<http://localhost:3000>. Provider keys are unnecessary for this demo.

## 0:00–0:45 — Set the watchlist

Open **Add competitors**. Enter `https://acme.example`, then **Discover competitors**.
Explain that the agent learns the company and discovers four fictional competitors in mock mode.
Remove one suggestion, then **Start tracking**. Watch mapping and baseline captures appear in
the live feed. Open the dashboard when the watchlist is ready.

## 0:45–1:15 — Establish the baseline

Point out competitor brand cards, pricing/changelog/careers pages, last-checked times, and zero
credits used. The company selector separates this watchlist from **RivalWatch Demo** and other runs.
Use **Check now** on a careers page: identical content takes the short record branch without research.

## 1:15–2:00 — Trigger a strategic signal

Expand **Demo controls**, then click **Simulate competitor price cut**. This changes a fixture pricing
page in the selected company and uses the same graph as a real scrape or webhook. Open **Agent feed**:
fetchSnapshot → diff → classify → research → strategize → notify. Expand event details to inspect
the run ID and tool metadata. Optional Slack is skipped when unconfigured.

Open **Changes**. Show the new significant change, side-by-side removed/added lines, reasoning,
implications, and recommended response. Expand **Captured screenshot**; explain it is explicitly
labeled fixture imagery in mock mode.

## 2:00–2:35 — Turn evidence into a response

Open **Battlecards** and show the generated strategy for the changed competitor. Return to the
dashboard and ask “What has BeaconOps changed this month?” in chat. The answer streams from stored
evidence. Explain that real model reasoning requires Mistral/NVIDIA credentials; mock reasoning is
deterministic and makes no live-market claims.

## 2:35–3:00 — Close the loop

Toggle dark mode and briefly resize to mobile. Show **Seed demo history**, which preserves existing
data, and select **RivalWatch Demo** to inspect four days of history. Recap: discover, confirm, watch,
explain, respond. Every step leaves a persisted trace.

If a check fails, read its error state or retry rather than narrating a successful result. Mock runs
finish quickly; their full traces remain visible in the feed. `npm --prefix backend run smoke` and
`npm --prefix frontend run smoke` repeat the workflow as automated checks.
