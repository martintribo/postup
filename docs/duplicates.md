# Duplicate functions

This is a compare-only experiment. It follows the strategy of writing a plain-language description of each function, clustering those descriptions, then checking the actual code.

## Rerun

No API key is required. Descriptions are stored in the repo.

```bash
npm run duplicates
```

That command re-extracts functions from `src/`, reads `docs/duplicates/descriptions.json`, clusters by TF-IDF cosine similarity, and writes:

- `docs/duplicates/clusters.json`
- `docs/duplicates/report.md`
- `docs/duplicates/viewer.html`

Open `docs/duplicates/viewer.html` in a browser.

Before and after snapshots from this experiment:

- `docs/duplicates/before-report.md` and `docs/duplicates/before-viewer.html`
- `docs/duplicates/after-report.md` and `docs/duplicates/after-viewer.html`

To refresh the stored function list only:

```bash
node scripts/duplicates/extract.mjs docs/duplicates/functions.json
```

If you add a function, add its description to `docs/duplicates/descriptions.json` before clustering. The cluster step does not call an LLM.
