# Contributing to the performance fork

Target [`suveshmoza/react` on `experimenting-react-perfs`](https://github.com/suveshmoza/react/tree/experimenting-react-perfs) for changes to this experiment. The [React contribution guide](https://reactjs.org/docs/how-to-contribute.html) covers upstream work.

## Set up the checkout

Use the Node version in [.nvmrc](.nvmrc) and Yarn Classic from [mise.toml](mise.toml). If you use mise, run `mise install` first.

```sh
git clone --branch experimenting-react-perfs https://github.com/suveshmoza/react.git
cd react
yarn install --frozen-lockfile
node scripts/jest/jest-cli.js --ci --no-watchman ReactDOMInput
```

The [benchmark fixture](fixtures/update-bench/README.md#prerequisites) has its own dependencies. The [performance report](BRANCH_PERFORMANCE.md#reproduce-the-results) explains how to build both revisions and compare them with published React.

## Review a change

- Credit work inherited from [`sebmck/one-update-path`](https://github.com/sebmck/react/tree/sebmck/one-update-path) with a link to the original commit. The [credits](BRANCH.md#credits) and [fork change log](BRANCH_MILESTONES.md) show where this branch’s changes begin.
- For a bug, include a small reproduction and a test that fails before the fix. Record the renderer, release channel and exact revision.
- For an optimization, keep the fixture and inputs fixed. Include the raw samples, both build IDs, browser version and any size or latency regressions. Check the resulting UI in each build.
- For changes to Fiber storage, exercise both DOM and persistent renderers. Check ref identity, error boundaries and what happens when a render pauses. See the [test guide](BRANCH_TESTING.md).

## What runs on GitHub

The inherited [runtime workflow](.github/workflows/runtime_build_and_test.yml) filters push and pull request events by branch. Its filter excludes `experimenting-react-perfs`. A push here can have no runtime checks. Record local results separately from GitHub Actions.

The main job matrix uses the Node version in `.nvmrc`. The compatibility job also covers Node 22 and 24. On matching pull requests it selects Fizz, Flight and a few DOM suites. On matching pushes it runs the full experimental suite. A manual run covers both channels.
