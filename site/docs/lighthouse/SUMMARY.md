# Lighthouse summary (measured, not estimated)

## Method and caveats (read first)

- Scores come from a headless Chrome in a sandbox container with a SOFTWARE-rendered (SwiftShader) WebGL stack. They are lab numbers, not field data.
- Runs per cell: 1 (a single run or fewer than 3: variance is unknown, treat +/- several points as noise).
- Throttling is simulated (mobile preset: 4x CPU slowdown, slow 4G; desktop preset: no CPU slowdown), not applied.
- In software-renderer mode the site defers the 3D scene until the first trusted user input (or 15 s) and shows the poster fallback first. The index results therefore describe the poster-first path, NOT the full 3D experience. Real-GPU Core Web Vitals are unmeasured.
- Served from a local static server over HTTP on loopback with the generated `_headers` applied (so CSP problems would surface as console errors).
- "prod" = SITE_MODE=production build (indexable, SEO category meaningful). "demo" = SITE_MODE=demo build (noindex + X-Robots-Tag): the "is-crawlable" audit is EXPECTED to fail there, which caps its SEO score on purpose.
- Date: 2026-12-17T12:14:20.902Z. Lighthouse 13.9.0, Chrome/158.0.8127.88.

## Results

| Build | Page | Device | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| prod | index | mobile | 100 | 100 | 100 | 100 | 1.06 s | 1.06 s | 78 ms | 0.000 | 1.50 s |
| prod | index | desktop | 100 | 100 | 100 | 100 | 0.54 s | 0.54 s | 0 ms | 0.001 | 0.54 s |
| prod | legal | mobile | 97 | 100 | 100 | 100 | 2.12 s | 2.12 s | 0 ms | 0.000 | 2.12 s |
| prod | legal | desktop | 100 | 100 | 100 | 100 | 0.42 s | 0.42 s | 0 ms | 0.000 | 0.42 s |
| demo | index | mobile | 97 | 100 | 100 | 66 | 1.91 s | 1.91 s | 140 ms | 0.000 | 1.91 s |
| demo | index | desktop | 100 | 100 | 100 | 66 | 0.43 s | 0.43 s | 0 ms | 0.001 | 0.51 s |
| demo | legal | mobile | 99 | 100 | 100 | 63 | 1.68 s | 1.68 s | 0 ms | 0.000 | 1.68 s |
| demo | legal | desktop | 100 | 100 | 100 | 63 | 0.46 s | 0.46 s | 0 ms | 0.000 | 0.46 s |

## Audits below 0.9 (top 8 per cell)

- prod/index/mobile: audits below 0.9: valid-source-maps (0), network-dependency-tree-insight (0), render-blocking-insight (0), unused-css-rules (0.5), unused-javascript (0.5), document-latency-insight (0.5), max-potential-fid (0.86), interactive (0.88)
- prod/index/desktop: audits below 0.9: valid-source-maps (0), unused-javascript (0), forced-reflow-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), unused-css-rules (0.5), document-latency-insight (0.5)
- prod/legal/mobile: audits below 0.9: unused-css-rules (0), unused-javascript (0), network-dependency-tree-insight (0), render-blocking-insight (0), document-latency-insight (0.5), first-contentful-paint (0.8)
- prod/legal/desktop: audits below 0.9: unused-css-rules (0), unused-javascript (0), network-dependency-tree-insight (0), render-blocking-insight (0), document-latency-insight (0.5)
- demo/index/mobile: audits below 0.9: valid-source-maps (0), unused-javascript (0), is-crawlable (0), forced-reflow-insight (0), network-dependency-tree-insight (0), render-blocking-insight (0), unused-css-rules (0.5), document-latency-insight (0.5)
- demo/index/desktop: audits below 0.9: valid-source-maps (0), unused-javascript (0), is-crawlable (0), network-dependency-tree-insight (0), render-blocking-insight (0), unused-css-rules (0.5), document-latency-insight (0.5)
- demo/legal/mobile: audits below 0.9: unused-css-rules (0), unused-javascript (0), is-crawlable (0), network-dependency-tree-insight (0), render-blocking-insight (0), document-latency-insight (0.5)
- demo/legal/desktop: audits below 0.9: unused-css-rules (0), unused-javascript (0), is-crawlable (0), network-dependency-tree-insight (0), render-blocking-insight (0), document-latency-insight (0.5)

Raw reports: `docs/lighthouse/<build>-<page>-<device>.report.html|json`. Reproduce: `npm run lighthouse`.
