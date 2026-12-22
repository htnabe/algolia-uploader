# Contributing

This guide is for developers contributing to this repository.

## 1. Development environment setup

- CI tests on Node.js 22.22.1. Use npm 11.21.3 to update dependencies with `npm run update`, which requires Node.js 22.22.2 or newer in the 22 line, 24.15.0 or newer in the 24 line, or Node.js 26+.
- Install dependencies:

```bash
npm ci
```

- For runtime checks, prepare `.env` as described in [quick-start.md](./quick-start.md).

## 2. Local development and debugging

Run the CLI locally:

```bash
npm run dev
```

Use your local input directory and Algolia credentials through environment variables.

## 3. Build, lint, and test commands

- Build:

```bash
npm run build
```

- Lint:

```bash
npm run lint
```

- Lint with autofix:

```bash
npm run lint:fix
```

- Unit tests:

```bash
npm test
```

## 4. Unit test policy

- Add or update tests for every behavior change.
- Keep tests deterministic and isolated.
- Run `npm test` before pushing.
- After editing a workflow's `uses:` entries, regenerate `.github/workflows/actions.lock` with the [GitHub Actions lockfile extension](https://github.com/github/gh-actions-lock) (`gh actions-lock`), verify it with `npm run check:actions-lock`, and commit it with the workflow.
- Pre-push hook also runs tests. Do not bypass failures.

## 5. Workflow and pull requests

- Follow commit and branch rules in [git-workflow.md](./git-workflow.md).
- Follow the pull request structure in [.github/PULL_REQUEST_TEMPLATE.md](../../.github/PULL_REQUEST_TEMPLATE.md).
- Update related documentation when behavior or usage changes.

## 6. Related references

- Project structure and ownership: [repository-map.md](./repository-map.md)
- Release process (maintainers): [publishing.md](./publishing.md)
- End-user execution steps: [quick-start.md](./quick-start.md)
