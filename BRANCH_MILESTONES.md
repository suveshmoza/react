# Experiments on `experimenting-react-perfs`

[Branch guide](BRANCH.md) · [Measurements](BRANCH_PERFORMANCE.md) · [Tests](BRANCH_TESTING.md)

This log follows the changes in [Suvesh Moza’s fork](https://github.com/suveshmoza/react/tree/experimenting-react-perfs) since it branched from [`sebmck/one-update-path`](https://github.com/sebmck/react/tree/sebmck/one-update-path) at [`b4365660b1`](https://github.com/sebmck/react/commit/b4365660b1). Each entry links to code. The [benchmark snapshot](BRANCH_PERFORMANCE.md) measures the combined result at one revision. It cannot isolate the effect of any one commit.

## December 25, 2026

- [Merged four upstream changes](https://github.com/suveshmoza/react/commit/de4c4629ed) through [`react/react@599f5cd016`](https://github.com/react/react/commit/599f5cd016). The merge picked up the pinned GitHub Actions and Node compatibility tests. Sebastian McKenzie’s branch had already [simplified input tracking](https://github.com/sebmck/react/commit/5a98598533) and [removed the IE event fallback](https://github.com/sebmck/react/commit/5dc00387c9). The merge kept his [shadow DOM focus fix](https://github.com/sebmck/react/commit/0da84c34b0).
- [Protected error boundaries and view transitions](https://github.com/suveshmoza/react/commit/7b09e1efb8). If reading a prop throws, React retries on the child so the right boundary handles the error. A transition can need host work even when a leaf’s props compare equal.
- [Consolidated optional storage](https://github.com/suveshmoza/react/commit/9d62144f40). A mode flag guards access to one shared WeakMap. The root keeps its own update queue. The build also accounts for call-site size when joining functions.
- [Reduced the common Fiber layout from 23 fields to 16](https://github.com/suveshmoza/react/commit/7b1b9f2f1a). Some fields share storage according to the node type. This change also introduced an early exit for unchanged host leaves. Field counts describe the object layout. Measuring heap usage requires a separate experiment.
- [Grouped related helpers](https://github.com/suveshmoza/react/commit/9ed1565951) and [shared repeated literals](https://github.com/suveshmoza/react/commit/a5c51dd4a6) in the production client build.

## December 24, 2026

- [Skipped child effect traversal for isolated host changes](https://github.com/suveshmoza/react/commit/37ef33a050) and [reused external store snapshots](https://github.com/suveshmoza/react/commit/29fcaeb1da) during consistency checks.
- [Added an optional split client build](https://github.com/suveshmoza/react/commit/1f9f9bcb71) and [a way to measure parallel loading](https://github.com/suveshmoza/react/commit/e06c606287). The [fixture instructions](fixtures/update-bench/README.md#parallel-compilation-of-the-dom-client) explain the extra requests and how to opt in. The reported timings use the default build.
- [Skipped unaffected siblings during context updates](https://github.com/suveshmoza/react/commit/14043b4bd1) and [indexed changes across nested providers](https://github.com/suveshmoza/react/commit/c662563dbc).
- [Deferred focus tracking until another edit](https://github.com/suveshmoza/react/commit/ff409dbebd) and added tests for [refs on moved rows](https://github.com/suveshmoza/react/commit/dbf61021a2) and [listeners on replaced fragment children](https://github.com/suveshmoza/react/commit/66ec187814).

## December 23, 2026

- [Reused work across Suspense retries](https://github.com/suveshmoza/react/commit/c0ce90ebd8). The accompanying [nested boundary test](https://github.com/suveshmoza/react/commit/05716152da) checks that later siblings still render.
- [Shared paths to the root](https://github.com/suveshmoza/react/commit/0922841101) when siblings schedule work in the same update.
- [Added a form replay benchmark](https://github.com/suveshmoza/react/commit/93c296cc24) and [looked up pending changes directly for non-radio fields](https://github.com/suveshmoza/react/commit/d2212321fe). The fixture checks that fields filled before hydration retain their values and each dispatch exactly one change.

## Earlier work

Sebastian McKenzie and the [original contributors](BRANCH.md#credits) developed the permanent tree, resumable renders and form replay in [`sebmck/react`](https://github.com/sebmck/react/tree/sebmck/one-update-path). Their [issue triage and fixes](ISSUES.md) are part of the starting revision. The [original milestone log](https://github.com/sebmck/react/blob/b4365660b1eae24eb62c930550b6618df85cad62/BRANCH_MILESTONES.md) preserves the earlier release history and contributor credits.

To see the complete history of this fork through the benchmark revision, run

```sh
git log --first-parent --oneline b4365660b1..de4c4629ed
```
