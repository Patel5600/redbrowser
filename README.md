# RedBrowser

The root is a topic directory with no feed requests. /ai has the AI features below. /health lists 50 recent ClinicalTrials.gov updates and /robotics lists 50 recent arXiv cs.RO submissions, including cross-listed work. Each has its own filters, saved IDs and exports. GET /api/catalog also supports source=health and source=robotics. The scheduled refresh covers all four catalogs. The public views cover recent samples only.

## Route map

| Route | Scope | Source or behavior |
| --- | --- | --- |
| / | Section directory and search form | No API requests |
| /search?q=robot | All bundled catalogs | Keyword matching across public records |
| /ai | Models, pricing, publishers, comparisons and history | Hugging Face and OpenRouter |
| /health | Registry updates by status, condition and country | ClinicalTrials.gov v2 |
| /robotics | Papers by author and primary subject | arXiv Atom feed for cs.RO |
| /saved | Device-local records | Existing watchlist IDs imported on first save |
| /sources | Source definitions and coverage | Static guidance |

A record has a stable URL with its source and ID. Its availability depends on the current source window or a local saved copy. Old hash links are mapped in public/routes.js. HTTP GET on a section loads a small static page, then the browser loads that section’s snapshot and validates the current feed. Upstream data is untrusted. Links use fixed source hosts or reviewed historical references. Avoid sensitive queries as search terms appear in URLs.

## AI section

A public AI model index with separate Hugging Face download rankings, OpenRouter pricing, publisher pages, comparisons, a device-local watchlist, and a curated history. The two sources overlap. Their counts are independent.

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
