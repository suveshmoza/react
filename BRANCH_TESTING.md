# Testing `experimenting-react-perfs`

[Branch guide](BRANCH.md) · [Performance report](BRANCH_PERFORMANCE.md) · [Contributing](CONTRIBUTING.md)

The branch changes which components React visits and where it stores their state. A fast update can still leave stale text, detach a ref, lose a keystroke or send a thrown error to the wrong boundary. Check the visible result and observable side effects before comparing times.

The test matrix below runs this fork’s code. Many suites came from [Sebastian McKenzie’s branch](https://github.com/sebmck/react/tree/sebmck/one-update-path), including the [throwing prop tests](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/packages/react-dom/src/__tests__/ReactDOMUnusualValues-test.js). Those tests helped catch a regression in this fork’s [host leaf shortcut](https://github.com/suveshmoza/react/commit/7b09e1efb8).

## What to test

| Change | Behavior to check | Start here |
| --- | --- | --- |
| Skip an unchanged host leaf | A throwing prop getter reaches the closest boundary. Unchanged siblings can still animate after a move. | [Unusual values](packages/react-dom/src/__tests__/ReactDOMUnusualValues-test.js) and [view transitions](packages/react-dom/src/__tests__/ReactDOMViewTransition-test.js) |
| Reuse a path through the tree | Siblings with pending work still update. A resumed render preserves state and order. | [Partial children](packages/react-reconciler/src/__tests__/ReactPartialChildren-test.js) and [direct updates](packages/react-dom/src/__tests__/ReactDOMDirectUpdates-test.js) |
| Track controlled inputs | Replayed changes fire once. Focus, selection and the DOM value agree with the committed state. | [Form fields](packages/react-dom/src/__tests__/ReactDOMFormFields-test.js) and [selection](packages/react-dom/src/__tests__/ReactDOMSelection-test.js) |
| Store optional Fiber fields | Fragment observers see the right ref objects and the expected call counts across updates. | [Fabric fragment refs](packages/react-native-renderer/src/__tests__/ReactFabricFragmentRefs-test.internal.js) |
| Pause and retry Suspense | Later siblings render and the fallback is removed after a successful retry. | [Suspense with the noop renderer](packages/react-reconciler/src/__tests__/ReactSuspenseWithNoopRenderer-test.js) |
| Run on Node 26 | Streaming tests handle pooled buffers, stream timing and the Node global environment. | [Flight in Node](packages/react-server-dom-webpack/src/__tests__/ReactFlightDOMNode-test.js) and [frame scheduling](packages/shared/__tests__/ReactDOMFrameScheduling-test.js) |

## Local test matrix

**3,718 test executions passed** on December 25, 2026 at [`de4c4629ed`](https://github.com/suveshmoza/react/commit/de4c4629ed) with Node 26.15.1. The count includes the same tests run in several configurations.

| Source configuration | Stable | Experimental |
| --- | ---: | ---: |
| Development, 14 suites | 927 passed | 927 passed |
| Production, 14 suites | 927 passed | 927 passed |
| Persistent renderer, Fabric fragment refs | 5 passed | 5 passed |

Run the same checks from the [repository root](CONTRIBUTING.md#set-up-the-checkout). Stable and experimental select different feature flags in this fork’s source.

```sh
set -e
cases='React(DOM(DirectUpdates|FormFields|Input|Selection|UnusualValues|ViewTransition|FizzStaticBrowser|FizzSuspenseList|FrameScheduling)|FlightDOM(Edge|Node)|FlightAsyncDebugInfo|PartialChildren|SuspenseWithNoopRenderer)-test'
for channel in stable experimental; do
  for mode in development production; do
    node scripts/jest/jest-cli.js --ci --no-watchman --maxWorkers=4 \
      --release-channel="$channel" --env="$mode" --testPathPatterns="$cases"
  done
  node scripts/jest/jest-cli.js --ci --no-watchman --runInBand \
    --release-channel="$channel" --persistent ReactFabricFragmentRefs
done
```

These commands select regression suites. Full repository tests, the GitHub Actions matrix, release builds and cross-version compatibility require separate runs. See [what runs on GitHub](CONTRIBUTING.md#what-runs-on-github) for the branch filters.

## Browser checks

The [benchmark recipe](BRANCH_PERFORMANCE.md#reproduce-the-results) runs checks alongside the timers.

- [Page scenarios](fixtures/update-bench/scenarios.js) compare the final HTML of every build after removing scripts and generated IDs. A mismatch causes a nonzero exit. Matching HTML can still hide a difference in focus or event order.
- [Repeated updates](fixtures/update-bench/src/updates-app.js) check the expected result after each timed sample. A sample can contain many changes to the same row.
- [Form replay](fixtures/update-bench/src/replay-inputs-app.js) fails on a missed or duplicate change, a mismatched value, a disconnected field or a recoverable hydration error.

For a suspected behavioral regression, reduce the reproduction to one input sequence and add it to the closest suite. Run it on the two revisions with the same feature flags. Include the first observable difference in the report.

## Coverage

The [sebmck branch’s coverage report](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH_TESTING.md) belongs to the inherited code. The current test counts do not measure branch or function coverage.

To collect fresh data, follow the [coverage fixture instructions](fixtures/update-bench/README.md#scripts). The optional `GUIDE=../../BRANCH_TESTING.md` setting writes a complete report into the sections below. The generator needs all five marker pairs.

<!-- coverage-version -->

No instrumented coverage run is included in this snapshot.

<!-- /coverage-version -->

<!-- coverage-files -->
<!-- /coverage-files -->

<!-- coverage-checks -->
<!-- /coverage-checks -->

<!-- coverage-gaps -->
<!-- /coverage-gaps -->

<!-- coverage-features -->
<!-- /coverage-features -->
