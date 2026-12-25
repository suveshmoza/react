# Performance of `experimenting-react-perfs`

[Branch guide](BRANCH.md) · [Raw measurements](branch-graphs/results.json) · [Reproduce the results](#reproduce-the-results)

**The workload matters.** In Chromium, the fork updated the DOM after filtering 1,000 items in 7.29 ms, compared with 8.62 ms on published React. By the next frame the medians were 16.39 and 15.62 ms. Compared with published React, the fork reached the DOM checkpoint sooner in all nine rounds. It reached the frame checkpoint sooner in only three.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/filter-dark.svg">
  <img src="branch-graphs/filter-light.svg" alt="Chromium filter time in milliseconds. React 19.3.1, sebmck and suveshmoza took 8.62, 7.51 and 7.29 to update the DOM and 15.62, 16.58 and 16.39 through the next frame.">
</picture>

## What was compared

| Label | Code | Build |
| --- | --- | --- |
| 19.3.1 | Published `react` and `react-dom` 19.3.1, `scheduler` 0.28.0 | npm production packages |
| sebmck | [Sebastian McKenzie’s `sebmck/one-update-path`](https://github.com/sebmck/react/tree/sebmck/one-update-path) at [`b4365660b1`](https://github.com/sebmck/react/commit/b4365660b1) | Stable channel, production |
| suveshmoza | [`de4c4629ed`](https://github.com/suveshmoza/react/commit/de4c4629ed), `suveshmoza/react` on `experimenting-react-perfs` | Stable channel, production |

Sebastian McKenzie and the [original contributors](BRANCH.md#credits) developed the [benchmark suite](https://github.com/sebmck/react/tree/b4365660b1eae24eb62c930550b6618df85cad62/fixtures/update-bench) used for page interactions, repeated updates and bundle size. Suvesh Moza added the [form replay benchmark](https://github.com/suveshmoza/react/commit/93c296cc24). All measurements here come from fresh runs on this fork.

The **vs sebmck** column measures the combined changes since the fork point, including the upstream merge. The npm comparison also includes inherited changes and differences in package format. Both source builds used the same fixture checkout. The optional split client build was off.

Measurements ran on December 25, 2026 on one Apple M4 Mac (arm64), with Node 26.15.1, JDK 17, Playwright 1.66.1, Chromium headless shell 160.0.8195.19 and Firefox 162.0.1. The fixture used Rolldown 1.5.1 for page scenarios and esbuild 0.25.12 for isolated updates and replay. There was no CPU throttling.

All times are medians in milliseconds. The percentage columns give `100 × (fork / reference − 1)` from the unrounded measurements. **Negative means less time or fewer bytes.** Small gaps can come from timer precision and run order. These samples do not establish statistical significance.

## Form hydration

**At 1,000 fields the fork took 93.8% less time than the sebmck branch.** The gap widened as the form grew. At 250 fields the fork took 23 ms and the sebmck branch took 98.6 ms.

A browser restores a quantity in each input of a server-rendered order form before React loads. Each change updates shared state. The [fixture](fixtures/update-bench/src/replay-inputs-app.js) verifies one event per input, the committed state, the DOM value and that the original fields remain connected. A mismatch fails the run.

The total starts at `hydrateRoot`. The second measurement starts at the first change handler, so it is part of the total. Each build warms up with 32 fields in a fresh page. The starting build alternates across five Chromium rounds. This comparison covers the two source revisions only.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/replay-dark.svg">
  <img src="branch-graphs/replay-light.svg" alt="Median time to hydrate and replay 500 and 1,000 restored fields. The table gives the times for both source revisions.">
</picture>

<!-- replay-inputs-chromium -->

| Workload (ms) | sebmck | suveshmoza | vs sebmck |
| --- | ---: | ---: | ---: |
| Hydrate and replay 250 fields | 98.60 | 23.00 | -76.7% |
| From first change on 250 fields | 97.00 | 21.50 | -77.8% |
| Hydrate and replay 500 fields | 610.10 | 71.00 | -88.4% |
| From first change on 500 fields | 601.50 | 66.70 | -88.9% |
| Hydrate and replay 1,000 fields | 4438.30 | 276.30 | -93.8% |
| From first change on 1,000 fields | 4424.10 | 255.40 | -94.2% |

<!-- /replay-inputs-chromium -->

## Page interactions

[Five scenarios](fixtures/update-bench/src/scenarios-app.js) open a task list, click a server-rendered page during hydration, type in a form, search and filter the list, and open and close a dialog. Each build runs in a fresh browser each round. The first build rotates over nine rounds. The fixture warms the HTTP cache, checks the resulting HTML across builds and takes the median of repeated actions within a run.

- **Done** ends when the expected DOM change appears. Opening and the first click include script loading from the warm cache.
- **Painted** includes the next animation frame and a subsequent task. It approximates browser work through that frame. It does not measure when a physical display refreshed.

### Chromium

<!-- scenarios-chromium -->

| Workload (ms) | 19.3.1 | sebmck | suveshmoza | vs 19.3.1 | vs sebmck |
| --- | ---: | ---: | ---: | ---: | ---: |
| Open a page, done | 33.11 | 34.46 | 34.14 | +3.1% | -0.9% |
| Open a page, painted | 46.33 | 47.53 | 46.92 | +1.3% | -1.3% |
| First click while a page opens, done | 33.55 | 33.47 | 33.70 | +0.5% | +0.7% |
| First click while a page opens, painted | 36.91 | 37.06 | 36.96 | +0.1% | -0.3% |
| Type in a form, done | 1.22 | 1.19 | 1.21 | 0.0% | +2.1% |
| Type in a form, painted | 5.19 | 5.17 | 5.35 | +3.1% | +3.3% |
| Type in a search field above 1,000 items, done | 0.690 | 0.655 | 0.645 | -6.5% | -1.5% |
| Type in a search field above 1,000 items, painted | 7.41 | 7.16 | 7.25 | -2.1% | +1.2% |
| Filter 1,000 items, done | 8.62 | 7.51 | 7.29 | -15.4% | -2.9% |
| Filter 1,000 items, painted | 15.62 | 16.58 | 16.39 | +5.0% | -1.2% |
| Open a dialog, done | 3.33 | 3.50 | 3.28 | -1.5% | -6.4% |
| Open a dialog, painted | 7.39 | 7.56 | 7.34 | -0.8% | -2.9% |
| Close a dialog, done | 1.35 | 1.30 | 1.35 | -0.4% | +3.8% |
| Close a dialog, painted | 4.98 | 5.02 | 5.09 | +2.2% | +1.6% |

<!-- /scenarios-chromium -->

### Firefox

Filtering showed the largest gap at the frame checkpoint. The fork took 26.90 ms versus 26.76 ms on the sebmck branch and 19.66 ms on published React. Most of this difference was already present at the fork point.

<!-- scenarios-firefox -->

| Workload (ms) | 19.3.1 | sebmck | suveshmoza | vs 19.3.1 | vs sebmck |
| --- | ---: | ---: | ---: | ---: | ---: |
| Open a page, done | 22.44 | 21.92 | 24.12 | +7.5% | +10.0% |
| Open a page, painted | 52.12 | 51.86 | 51.20 | -1.8% | -1.3% |
| First click while a page opens, done | 21.38 | 20.66 | 22.12 | +3.5% | +7.1% |
| First click while a page opens, painted | 23.18 | 22.62 | 23.96 | +3.4% | +5.9% |
| Type in a form, done | 1.60 | 1.80 | 1.80 | +12.5% | 0.0% |
| Type in a form, painted | 13.12 | 12.96 | 13.10 | -0.2% | +1.1% |
| Type in a search field above 1,000 items, done | 1.02 | 0.880 | 0.820 | -19.6% | -6.8% |
| Type in a search field above 1,000 items, painted | 12.76 | 11.94 | 12.08 | -5.3% | +1.2% |
| Filter 1,000 items, done | 10.84 | 11.06 | 10.82 | -0.2% | -2.2% |
| Filter 1,000 items, painted | 19.66 | 26.76 | 26.90 | +36.8% | +0.5% |
| Open a dialog, done | 4.90 | 4.72 | 5.14 | +4.9% | +8.9% |
| Open a dialog, painted | 9.86 | 9.28 | 9.44 | -4.3% | +1.7% |
| Close a dialog, done | 1.70 | 1.70 | 1.70 | 0.0% | 0.0% |
| Close a dialog, painted | 4.42 | 4.20 | 4.44 | +0.5% | +5.7% |

<!-- /scenarios-firefox -->

## Repeated updates

The [update fixture](fixtures/update-bench/src/updates-app.js) mounts a fresh tree for each build in each of nine rounds and checks the expected result after timing. It reverses the order on alternate rounds and repeats 19.3.1 as a noise check. These measurements exclude paint. For the single-row case, most of the gap to published React is already present in the sebmck branch. See the **vs sebmck** column for the incremental change.

Most cases warm up 20 times, then record 40 samples. The single-row case warms up once, then records five batches of 1,000 changes each. The 100-of-4,000 case batches 20 changes per sample. The [timing helper](fixtures/update-bench/builds.js) averages the lower quartiles for even and odd samples so both directions of a toggle contribute. The table shows the median of those per-round values.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/rows-dark.svg">
  <img src="branch-graphs/rows-light.svg" alt="Time to update props on all 10,000 rows, comparing React 19.3.1, sebmck and suveshmoza in Chromium and Firefox. Both tables include a repeated stable run.">
</picture>

Passing new props to every row took less time on the fork than on published React in all nine rounds in both browsers. This isolated measurement excludes layout and painting. It cannot predict how quickly the filtered task list above will appear.

### Chromium updates

<!-- updates-chromium -->

| Workload (ms) | 19.3.1 | sebmck | suveshmoza | vs 19.3.1 | vs sebmck | 19.3.1 rerun |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 of 10,000 rows updates its own state | 0.401 | 0.0014 | 0.0013 | -99.7% | -3.7% | 0.400 |
| 10,000 rows get new props | 4.65 | 4.65 | 3.95 | -15.1% | -15.1% | 4.65 |
| 100 of 4,000 components update their own state | 0.215 | 0.0625 | 0.0600 | -72.1% | -4.0% | 0.210 |
| 10,000 components read a context | 3.00 | 3.15 | 2.95 | -1.7% | -6.3% | 3.05 |
| open and close a dialog with Suspense after 4,000 components | 1.60 | 1.65 | 1.50 | -6.2% | -9.1% | 1.60 |
| 4,000 components run their effects again | 2.15 | 2.10 | 1.95 | -9.3% | -7.1% | 2.10 |
| type into 1,000 inputs with the same state | 0.800 | 0.900 | 0.700 | -12.5% | -22.2% | 0.850 |

<!-- /updates-chromium -->

### Firefox updates

<!-- updates-firefox -->

| Workload (ms) | 19.3.1 | sebmck | suveshmoza | vs 19.3.1 | vs sebmck | 19.3.1 rerun |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 of 10,000 rows updates its own state | 0.708 | 0.0018 | 0.0016 | -99.8% | -12.6% | 0.716 |
| 10,000 rows get new props | 7.12 | 8.00 | 6.17 | -13.3% | -22.9% | 7.27 |
| 100 of 4,000 components update their own state | 0.329 | 0.110 | 0.106 | -67.8% | -3.6% | 0.330 |
| 10,000 components read a context | 5.46 | 5.45 | 5.04 | -7.7% | -7.5% | 5.47 |
| open and close a dialog with Suspense after 4,000 components | 2.85 | 2.47 | 2.43 | -14.7% | -1.6% | 2.76 |
| 4,000 components run their effects again | 3.34 | 3.27 | 3.26 | -2.4% | -0.3% | 3.33 |
| type into 1,000 inputs with the same state | 1.23 | 1.03 | 1.02 | -17.1% | -1.0% | 1.23 |

<!-- /updates-firefox -->

## Bundle size

The [size fixture](fixtures/update-bench/size.js) minifies a small entry point with each bundler and applies gzip level 9 to all of its JavaScript. Each cell is a byte count from one build. Rows without a bundler suffix use esbuild.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/bundle-dark.svg">
  <img src="branch-graphs/bundle-light.svg" alt="The fork adds 6,887 gzip bytes for createRoot and 6,547 for hydrateRoot compared with the sebmck branch in Rolldown.">
</picture>

<!-- size-chromium -->

| Bundle (bytes) | 19.3.1 | sebmck | suveshmoza | vs 19.3.1 | vs sebmck |
| --- | ---: | ---: | ---: | ---: | ---: |
| createRoot | 68,882 | 68,825 | 75,798 | +10.0% | +10.1% |
| createRoot, Rolldown | 67,170 | 67,448 | 74,335 | +10.7% | +10.2% |
| hydrateRoot | 68,882 | 74,839 | 81,601 | +18.5% | +9.0% |
| hydrateRoot, Rolldown | 67,238 | 73,403 | 79,950 | +18.9% | +8.9% |
| Library using require | 68,942 | 72,133 | 79,305 | +15.0% | +9.9% |
| Library using require, Rolldown | 67,228 | 70,997 | 78,098 | +16.2% | +10.0% |
| Most features | 69,273 | 76,743 | 83,710 | +20.8% | +9.1% |
| Most features, Rolldown | 67,715 | 75,483 | 82,187 | +21.4% | +8.9% |

<!-- /size-chromium -->

## Reproduce the results

Use the [repository setup](CONTRIBUTING.md#set-up-the-checkout), JDK 17 on your path and a checkout with both source commits. Run from the repository root. The first command creates a fresh directory because `build.js` refuses to overwrite a build.

```sh
out=$(mktemp -d)
cd fixtures/update-bench
yarn install --frozen-lockfile
yarn playwright install chromium firefox
npm install --prefix "$out/npm" --ignore-scripts --no-audit --no-fund \
  react@19.3.1 react-dom@19.3.1 scheduler@0.28.0
ln -s "$out/npm/node_modules" "$out/stable"
CHANNEL=stable node build.js "$out/base" b4365660b1
CHANNEL=stable node build.js "$out/fork" de4c4629ed
```

Run one benchmark at a time. To use the exact Chromium headless shell listed above, set `CHROME` to its executable path. Otherwise the commands use Playwright’s bundled Chromium. Record its version if it differs from the one above.

```sh
export RESULTS="$out/results"
set -- "$out/stable" "$out/base" "$out/fork"
node size.js "$@"
engine=chromium
if [ -n "$CHROME" ]; then engine=chrome; fi
for browser in "$engine" firefox; do
  BROWSER="$browser" BUNDLER=rolldown ROUNDS=9 node scenarios.js "$@" \
    --only open first-click form filter dialog
done
for browser in "$engine" firefox; do
  BROWSER="$browser" ROUNDS=9 node updates.js "$@" --only \
    '1 of 10,000 rows updates' '10,000 rows get new props' \
    '100 of 4,000 components' 'open and close a dialog with Suspense' \
    '10,000 components read a context' '4,000 components run' \
    'type into 1,000 inputs'
done
BROWSER="$engine" ROUNDS=5 node replay-inputs.js "$out/base" "$out/fork"
cd ../..
```

### Refresh the figures

Run [`node branch-graphs/render.js`](branch-graphs/render.js) from the repository root to rebuild all figures and numeric tables from the checked-in samples. To replace the samples with the run above, use `node branch-graphs/render.js "$out/results"`. It imports the fixture results without local paths. For a new comparison, update the revision IDs in the renderer, the machine and version notes, the summaries and the image descriptions together. Check the diff before publishing.

### Profiling an update

From `fixtures/update-bench`, run `PROFILE=1 node updates.js "$out/base" "$out/fork" --only '10,000 rows get new props'` to see which functions consume CPU in Chromium. Keep profiling separate from timing runs.

<!-- floor -->

## How far from the floor

A separate [floor experiment](fixtures/update-bench/README.md#how-far-it-is-from-the-floor) compares a React update with the minimum hand-written DOM work for the same result. This snapshot does not include that comparison.

<!-- /floor -->

## Limits and earlier measurements

This run covers two desktop engines, one machine and selected fixtures. It does not measure WebKit, mobile devices, a cold network, retained heap, server throughput or full application performance. The [sebmck branch’s earlier performance report and images](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH_PERFORMANCE.md) describe other revisions and remain available for historical comparisons.
