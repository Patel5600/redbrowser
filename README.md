# RedBrowser

[Open the dashboard](https://redbrowser.vercel.app) · [Compare models](https://redbrowser.vercel.app/compare) · [Inspect sources and refreshes](https://redbrowser.vercel.app/sources)

RedBrowser is an AI model explorer. Search across model repositories, API listings, evaluation results and selected milestones with Ctrl/Cmd K or /. Open any model for source links, a reference and measurements. Sort or filter a table and export the matching records as JSON. Compare up to three models from the same catalog. The token calculator multiplies published text rates by the input and output volumes you specify. It makes no inference calls.

## What the charts measure

- [Epoch AI, Capabilities & benchmarking](https://epoch.ai/benchmarks) provides the [Epoch Capabilities Index](https://epoch.ai/eci) and ten evaluation suites. Selected rows have been regrouped, normalized to percentages for the test scores and reformatted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The ECI itself is an index. The frontier connects record ECI observations by release date for four labs, carrying in a record from before the window where available. Interpolated lines do not represent additional measurements.
- Model profiles show the highest reported version mean per matching Epoch model group and test. Individual run IDs remain available. The radar uses six axes with a 0–100 scale. Missing observations leave gaps. The overview chooses the highest ECI model with coverage on all six tests and the highest such model from a different lab.
- [Hugging Face Hub](https://huggingface.co/docs/hub/models-download-stats) supplies up to 5,000 public repositories ordered by rolling downloads. [OpenRouter](https://openrouter.ai/api/v1/models) supplies listings, supported parameters, context and USD rates per million text tokens. Unknown rates remain blank. Other fees or price tiers may apply.
- The first three mini charts group current records by creation, listing or release month. The fourth tracks the best ECI through each month. They cover 18 months including the partial current month. Counts across sources overlap.
- The [Open LLM Leaderboard v2](https://huggingface.co/datasets/open-llm-leaderboard/contents) archive is pinned to revision 9c09a7cae43334062a82cb164f2ef255013dafa2 from March 2025. Its six normalized scores are separate from Epoch scores. The curated timeline and this archive change only through review.

## Run and verify locally

Use Node.js 22+ and Python 3.10+ on PATH. There are no project dependencies to install.

```sh
node --test
node serve.js
```

Open [the local dashboard](http://127.0.0.1:4173). Set PORT to change the port. The site starts with the bundled snapshot, then checks the latest validated publication. To refresh the local snapshot from public sources, run `node refresh.js` followed by `node --test`. This changes only public/pack.json. A failed fetch or validation leaves that file as it was.

## Daily data and production

1. The GitHub Actions workflow in .github/workflows/catalog.yml runs on main at 03:23 UTC (08:53 IST) daily. The Actions tab also supports a manual run on main. Scheduling depends on GitHub Actions and can be delayed. The job uses the repository token with contents write access and a standard Linux runner. It requires no local computer, private data feed or API key.
2. The job tests the previous snapshot. The collectors read bounded public responses from fixed endpoints. The Python reader opens selected CSV members of Epoch’s ZIP in memory. Validation checks dates, IDs, minimum coverage, ten suites, numeric ranges, daily counts, changes, payload size and at least 80% ID retention per feed. A valid candidate atomically replaces the snapshot. Up to 31 daily totals and samples of the newest additions are retained.
3. Tests run again. Only public/pack.json is staged and committed. A conflicting push stops the job. Inspect a failed run before retrying. Changes to code, thresholds, data sources and workflows require human review. The job does not make code edits or bypass branch rules.
4. The Vercel project **redbrowser** uses the repository root, no framework, no installation or build step and the public output directory in vercel.json. Use the connected main branch or run `vercel deploy --prod` from the linked checkout for an approved release. No environment secrets or writable runtime disk are required.
5. The same-origin GET endpoint /api/catalog?source=all revalidates the published snapshot on the public main branch independently of Vercel builds. The other allowed values are hub, api, eci and runs. The browser checks on load, hourly while visible and on manual refresh. CDN caching can delay a change. If the endpoint is unavailable, the page keeps its current snapshot and shows the fallback state. Check /sources for the snapshot time. Use the deployment dashboard to roll back a bad release. Revert a bad data commit through review if the latest published data also needs rollback.

## Personalization and privacy

**For you** updates its ranking after Useful or Less like this. It uses a beta prior per catalog, publisher and category with an uncertainty bonus. Up to 500 explicit ratings, bookmarks and display preferences remain in browser storage on this device. Undo or reset feedback in the app. This changes suggested models only. There is no training service, automatic code generation, account sync or upload of feedback.

## Assets

[Inter](public/Inter-OFL.txt) and the [Lobe Icons](public/icons-license.txt) provider marks are served locally under their respective licenses. Charts use SVG and support reduced motion. No WebGL is required.
