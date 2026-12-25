# React performance experiments

[`suveshmoza/react` · `experimenting-react-perfs`](https://github.com/suveshmoza/react/tree/experimenting-react-perfs) · [Credits](#credits) · [Benchmarks](BRANCH_PERFORMANCE.md) · [Tests](BRANCH_TESTING.md) · [Change log](BRANCH_MILESTONES.md) · [Contributing](CONTRIBUTING.md)

This fork continues [Sebastian McKenzie’s (`@sebmck`) `one-update-path` branch](https://github.com/sebmck/react/tree/sebmck/one-update-path). Sebastian and the [original contributors](#credits) developed the permanent Fiber tree, resumable renders, input replay and the [fixes in the issue index](ISSUES.md).

How much work should React do when one field changes in a large form? This fork experiments with shorter paths through the reconciler, more compact Fiber objects and input handling during hydration. The tests check what the user sees, which events fire and whether state survives an interrupted render.

The measurements below cover [`de4c4629ed`](https://github.com/suveshmoza/react/commit/de4c4629ed) on December 25, 2026. The charts label the original branch at [`b4365660b1`](https://github.com/sebmck/react/commit/b4365660b1) as **sebmck** and this fork as **suveshmoza**. **React 19.3.1** is the published npm build.

## When the browser fills a form before React loads

**Replaying 1,000 prefilled fields took 276 ms on the fork and 4,438 ms on the sebmck branch** in Chromium. These are medians from five runs.

Sebastian’s branch already [replayed edits made before hydration](https://github.com/sebmck/react/commit/7a85a0c3c7) and [handled a field’s own hydration event](https://github.com/sebmck/react/commit/4a4b6f9629). Suvesh Moza added the [order form fixture](fixtures/update-bench/src/replay-inputs-app.js) and [direct lookups for pending changes](https://github.com/suveshmoza/react/commit/d2212321fe) to avoid scanning the pending set for every ordinary field. Radio buttons still need to check the group because selecting one button can change another.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/replay-dark.svg">
  <img src="branch-graphs/replay-light.svg" alt="For 500 fields the sebmck branch took 610 ms and the fork 71 ms. For 1,000 fields the sebmck branch took 4,438 ms and the fork 276 ms.">
</picture>

Each run verifies that every field receives exactly one change, retains its value and stays attached to the page. The [replay results](BRANCH_PERFORMANCE.md#form-hydration) compare the two source builds. This stress test exercises a large batch of restored values. A user typing one letter on an open page exercises a different path.

## What happens in an open app?

On a task list with 1,000 items, Chromium reached the expected DOM sooner on the fork than on React 19.3.1. The advantage disappeared by the next frame. In Firefox, the median through the next frame was 26.9 ms on the fork and 19.7 ms on React 19.3.1. The [full measurements](BRANCH_PERFORMANCE.md#page-interactions) include startup, forms and dialogs.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/filter-dark.svg">
  <img src="branch-graphs/filter-light.svg" alt="Filtering in Chromium. The fork updated the DOM in 7.29 ms versus 8.62 ms on React 19.3.1. The next frame took 16.39 ms versus 15.62 ms.">
</picture>

In the [isolated update benchmark](BRANCH_PERFORMANCE.md#repeated-updates), passing new props to 10,000 rows took 3.95 ms on the fork and 4.65 ms on the sebmck branch in Chromium. Firefox took 6.17 ms and 8.00 ms respectively. This test stops before paint.

**The bundle grew.** With Rolldown, a minified and gzipped `createRoot` entry took 74,335 bytes on the fork, 67,448 on the sebmck branch and 67,170 on published React. [Compare all eight bundle measurements](BRANCH_PERFORMANCE.md#bundle-size) before choosing a build.

## Try it locally

Use Node from [.nvmrc](.nvmrc), Yarn Classic and JDK 17 for the production build. Start with [the checkout instructions](CONTRIBUTING.md#set-up-the-checkout). From the repository root, compare your working tree with the fork point.

```sh
out=$(mktemp -d)
cd fixtures/update-bench
yarn install --frozen-lockfile
yarn playwright install chromium
CHANNEL=stable node build.js "$out/base" b4365660b1
CHANNEL=stable node build.js "$out/fork"
SIZES=64,128 ROUNDS=3 node replay-inputs.js "$out/base" "$out/fork"
```

The builds use temporary copies. Omitting the commit from the second command includes local changes. For a pinned three-way comparison, follow [the benchmark recipe](BRANCH_PERFORMANCE.md#reproduce-the-results).

### Try the fork in another app

From `fixtures/update-bench` in the same shell, run `node pack.js "$out/packages" HEAD` to create local archives of `react`, `react-dom` and `@types/react`. The type packer downloads a pinned upstream package. Install the matching React and React DOM archives together in a disposable checkout of your app.

```sh
# In the app, using the same shell as the build
npm install --no-save "$out"/packages/react-*.tgz
npm ls react react-dom
```

Check that the app and its dependencies resolve one copy of React. The version printed by `React.version` includes the short commit ID. The [packer](fixtures/update-bench/pack.js) uses committed sources even if you have local edits.

## How it works

The fork builds on [interrupted renders](https://github.com/react/react/pull/38863) and [Sebastian McKenzie’s permanent tree design](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH.md#-how-it-works). Suvesh Moza’s [subsequent changes](BRANCH_MILESTONES.md) target the cost of scheduling, rendering and committing updates on that design.

1. **Schedule.** When siblings update together, the reconciler can reuse their path to the root. A parent can skip siblings only when the recorded work accounts for every child. See [concurrent updates](packages/react-reconciler/src/ReactFiberConcurrentUpdates.js) and [lane storage](packages/react-reconciler/src/ReactFiberLaneStorage.js).
2. **Render.** Each mounted node has a permanent Fiber. A render creates temporary work where needed. [Child reconciliation](packages/react-reconciler/src/ReactChildFiber.js) can skip a host leaf when the props and primitive children are unchanged and the renderer permits it.
3. **Pause and resume.** An interrupted render owns its unfinished work. [Paused renders](packages/react-reconciler/src/ReactFiberPausedRender.js) track which nodes changed while paused so resuming can reuse work that is still valid.
4. **Commit.** After effects run, [the permanent tree](packages/react-reconciler/src/ReactFiberPermanentTree.js) takes the finished work. Links between committed nodes must lead to permanent Fibers before another render begins.

### What fits in a Fiber

The [common Fiber object](packages/react-reconciler/src/ReactFiber.js) starts with 16 fields, down from 23 at the fork point. Development and profiling builds can add more. Some fields do different jobs depending on the node type. For example, a host element and a function component have different uses for `stateNode`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="branch-graphs/fiber-dark.svg">
  <img src="branch-graphs/fiber-light.svg" alt="A new Fiber has four identity fields, four tree links, three data fields and five fields for scheduling and effects. Optional values can use a WeakMap.">
</picture>

[Storage helpers](packages/react-reconciler/src/ReactFiberPermanentFiber.js) keep infrequently used values in a shared WeakMap when they cannot fit inline. A bit in `mode` tells React whether a lookup is necessary. Use the helpers when reading queues, refs and dependencies. A smaller object layout alone cannot tell us how much heap an app retains.

### When React must visit a leaf

- If comparing props throws, React takes the normal child path so the nearest error boundary gets the error.
- A sibling can move during a view transition even if its props stay the same. The commit must retain the host update, including after a pause.
- Hydration still has to match existing DOM nodes. The shortcut stays off during that work.

The [test guide](BRANCH_TESTING.md#what-to-test) maps these cases to regression suites. [All 3,718 targeted test executions](BRANCH_TESTING.md#local-test-matrix) passed across the selected configurations.

## Compatibility

This is an experimental fork. `CHANNEL=stable` selects a feature configuration for the build. It does not turn the checkout into an official React release.

- Fiber internals differ from published React. Tools that read private fields directly can break. Use [DevTools built from the same source](packages/react-devtools-extensions/README.md) when investigating this renderer.
- The optional [split client build](fixtures/update-bench/README.md#parallel-compilation-of-the-dom-client) changes how the browser loads modules. The measurements here use the default build.
- The [issue index](ISSUES.md) preserves the sebmck branch’s triage of upstream reports. Confirm the behavior in this checkout before reporting a regression.

### Decisions

The [comparison patches](fixtures/update-bench/decisions) document intentional behavior differences used by differential tests. Check those patches before interpreting a mismatch. For example, removing a focused field does not guarantee a synthetic `onBlur` event. Persist important edits when closing the field as well.

### Differences from React today

- A change to a checkbox before hydration can be replayed through `onChange`. The [early interaction fixture](fixtures/update-bench/check-early-use.js) checks whether the edit survives.
- An update in a hidden Activity can wait while a sibling suspends. The updated value must appear as soon as the Activity becomes visible. The [Activity tests](packages/react-reconciler/src/__tests__/Activity-test.js) cover that boundary.

### Lessons from Suspense retries

Rendering behind a fallback can look redundant when no siblings follow the suspended component. A second render can see a newer deferred value and request different data. Removing that pass can leave the fallback visible indefinitely. See [the regression test](packages/react-dom/src/__tests__/ReactDOMRenderBehindFallback-test.js) and [earlier experiments](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH.md#-lessons-and-dead-ends).

## Credits

[Sebastian McKenzie](https://github.com/sebmck) led [`sebmck/react` at `sebmck/one-update-path`](https://github.com/sebmck/react/tree/sebmck/one-update-path). His [authorship notes](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH.md#who-made-it) credit Claude Opus 5.6 under his direction for most of the implementation. The branch also supplied the benchmark harness, regression tests and [issue triage](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/ISSUES.md).

Examples of fixes already present at the fork point include [document root events](https://github.com/sebmck/react/commit/9d7604415b), [controlled fields after a form reset](https://github.com/sebmck/react/commit/75f5f499fb) and [releasing finished Flight renders](https://github.com/sebmck/react/commit/fafb80ba49). The [issue index](ISSUES.md) links each recorded fix to its original commit.

Other contributions already in that branch include [Aiden Bai’s permanent tree fixes](https://github.com/sebmck/react/commit/8461c88e6a), [Ken Wheeler’s work on sparse list updates](https://github.com/sebmck/react/commit/184b4ade28), [Sam Saccone’s benchmark improvements](https://github.com/sebmck/react/commit/aca0b383e2) and [Suvesh Moza’s work on empty siblings](https://github.com/sebmck/react/commit/df92b0a516). The [original acknowledgments](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH.md#-people) also credit the reviewers and bug reporters.

The [fork change log](BRANCH_MILESTONES.md) covers work after that point, including the 16-field Fiber layout, the host leaf shortcut and its error and transition safeguards.

## Further reading

- [Performance report and reproduction commands](BRANCH_PERFORMANCE.md)
- [Test matrix and coverage limits](BRANCH_TESTING.md)
- [Milestones on this fork](BRANCH_MILESTONES.md)
- [Original design notes, contributors and experiments](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH.md) at the fork point
- [MIT license](LICENSE)
