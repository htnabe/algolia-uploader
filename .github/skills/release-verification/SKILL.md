---

name: release-verification
description: Verify npm publications and GitHub Releases for algolia-uploader, including propagation delays, exact release commits, and workflow dependency locks.
---

# Release Verification

Read [the publishing guide](../../../docs/development/publishing.md) for the release order and polling limits. Use the repository checks instead of recreating one-off commands:

- Before tagging, run `npm run check:release` in `--before-tag` mode with the exact main merge SHA and expected npm dist-tag. After tagging, run it again without `--before-tag`.
- Scope CI and publish runs to the merge SHA and the GitHub Release run to the tag. A green run for an earlier commit proves nothing about the current release.
- A success line in the publish log isn't proof that the registry is serving the package. Verify registry metadata and tarball availability; prefer the API over the npm website, which can return a browser-only error. If either is still absent after the documented retry window, report what is confirmed, stop before tagging, and do not republish based only on a 404.
- When a workflow's `uses:` changes, refresh the Actions lockfile and run `npm run check:actions-lock`. See the [contributor guide](../../../docs/development/CONTRIBUTING.md) for setup.
