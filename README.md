# RedBrowser

The root reads local snapshots for the illustrated directory, chart explorer and update list. Only individual sections request upstream refreshes. /ai has the AI features below. /health lists 50 recent ClinicalTrials.gov updates and /robotics lists 50 recent arXiv cs.RO submissions, including cross-listed work. Each has its own filters, saved IDs and exports. GET /api/catalog also supports source=health and source=robotics. The scheduled refresh covers all four catalogs. The public views cover recent samples only.

## Route map

| Route | Scope | Source or behavior |
| --- | --- | --- |
| / | Directory, charts and search | Bundled snapshots |
| /search?q=robot | All bundled catalogs | Keyword matching across public records |
| /ai | Models, pricing, publishers, comparisons and history | Hugging Face and OpenRouter |
| /ai?set=bench | Open LLM v2 benchmark archive | Fixed, filtered dataset with six normalized scores |
| /health | Registry updates by status, condition and country | ClinicalTrials.gov v2 |
| /robotics | Papers by author and primary subject | arXiv Atom feed for cs.RO |
| /saved | Device-local records | Existing watchlist IDs imported on first save |
| /sources | Source definitions and coverage | Static guidance |

A record has a stable URL with its source and ID. Its availability depends on the current source window or a local saved copy. Old hash links are mapped in public/routes.js. HTTP GET on a section loads a small static page, then the browser loads that section’s snapshot and validates the current feed. Upstream data is untrusted. Links use fixed source hosts or reviewed historical references. Avoid sensitive queries as search terms appear in URLs.

## AI section

A public AI model index with separate Hugging Face download rankings, OpenRouter pricing, publisher pages, comparisons, a device-local watchlist, and a curated history. The two sources overlap. Their counts are independent.

## Visual research tools

- The search icon or Ctrl/Cmd+K opens instant results. Slash focuses the visible search field. Search filters and pagination live in the URL. Saving is browser-local.
- The index counts catalog entries, not distinct products. The latest updates section excludes historical milestones and the benchmark archive. Regulatory records show registry updates, not outcomes. The animated wave is decorative and supports reduced motion.
- Distribution plots use filtered records. Hover over scatter points for exact values and click a point for its source record. Tables and record pages expose the same measures. The horizontal plot axis is log(1+x). Missing numeric values are excluded. No time trend is inferred from a single date.
- Compare two models inside the same catalog. Benchmark profiles use six fixed 0–100 axes. The OpenRouter calculator multiplies per-million text rates by token counts and excludes other fees.

### Benchmark provenance

[Open LLM Leaderboard v2 data](https://huggingface.co/datasets/open-llm-leaderboard/contents/tree/9c09a7cae43334062a82cb164f2ef255013dafa2), archived March 20, 2025. See [normalization](https://huggingface.co/docs/leaderboards/open_llm_leaderboard/normalization). These scores are separate from download counts and API listings.

Run `node benchmarks.js` to reconstruct the frozen numerical subset from the pinned revision. Of 470 rows marked Official Providers, the index includes 349 unflagged, original bfloat16 entries with a publisher/model ID and complete scores. One missing parameter count is excluded from size plots. Do not silently update this revision in the daily workflow. Review the evaluation protocol and tests first.

Run `node pages.js` after edits to the shared HTML generator. The pages are checked in for static hosting. Inter is bundled under public/Inter-OFL.txt. The scientific plates are original generated illustrations.

## Run locally

Node 22 or newer. No dependencies, API keys or account required.

```sh
node --test
node serve.js
```

Visit http://127.0.0.1:4173. Run `node refresh.js` to replace local fallback snapshots. Use a single writer. Failed sources keep their prior file. Snapshots are public metadata, never model weights.

## Deployment

Vercel project root is the repository root. Use the Other framework preset, static output public, and Node functions under api. No build command required. Confirm the production branch and domain before rollout. Revert the commit or restore the previous Vercel deployment on failure.

GET /api/catalog?source=hub or source=api returns a retrieval time in UTC and normalized rows. Only the four named endpoints are accepted. Invalid requests get 400, upstream failures 503. Each visit checks the CDN, which can serve cached data. The browser starts with bundled snapshots and falls back per source. A scheduled workflow, if enabled with write permission, refreshes snapshots at 03:23 UTC daily. Check Actions for actual completion. The source history remains hand-reviewed. No external alerts, account synchronization or comprehensive historical crawl.

## Sources

- https://huggingface.co/api/models?sort=downloads&limit=100
- https://openrouter.ai/api/v1/models
- Individual references in public/history.json

Download volume is a rolling count, not unique users. Prompt and completion pricing in USD per million tokens excludes extra request or modality fees. Negative or missing prices display as unknown. Catalog IDs and timestamps come from the source and do not prove original model release dates. The browser stores saved records locally, including source IDs. Cross-topic search uses the bundled snapshot. Section views revalidate against the API. Archive and search operate on the visible catalog dataset. This design is bounded by response size and client memory. Daily Git snapshots permit recovery but are not a full price-history API.
