import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "vitest";
import { checkRelease } from "./check-release.mjs";

const commit = "1".repeat(40);
const otherCommit = "2".repeat(40);
const artifact = "packed CLI";
const integrity = `sha512-${createHash("sha512").update(artifact).digest("base64")}`;
const tarball = "https://registry.npmjs.org/algolia-uploader/-/example.tgz";
const options = { version: "0.0.21", "dist-tag": "latest" };

function fixture({
  visible = true,
  latest = options.version,
  zip = artifact,
  tagCommit = commit,
  draft = false,
} = {}) {
  const commands = [];
  return {
    commands,
    fetch: async (url) =>
      url === `${tarball}?verify=${commit}`
        ? new Response(zip)
        : Response.json({
            "dist-tags": { latest },
            versions: visible
              ? {
                  [options.version]: {
                    gitHead: commit,
                    dist: { tarball, integrity },
                  },
                }
              : {},
          }),
    command: (program) => {
      commands.push(program);
      if (program === "git") {
        return [
          `${otherCommit}\trefs/tags/v${options.version}`,
          `${tagCommit}\trefs/tags/v${options.version}^{}`,
        ].join("\n");
      }
      return JSON.stringify({
        tagName: `v${options.version}`,
        isDraft: draft,
        isPrerelease: false,
        url: "https://github.com/htnabe/algolia-uploader/releases/tag/v0.0.21",
      });
    },
  };
}

test("validates the npm artifact before tagging without contacting GitHub", async () => {
  const io = fixture();
  await checkRelease({ ...options, "before-tag": true, commit }, io);
  assert.deepEqual(io.commands, []);
});

test("treats missing npm metadata as unpublished or not yet visible", async () => {
  await assert.rejects(
    checkRelease(options, fixture({ visible: false })),
    /not visible/,
  );
});

test("rejects a stale dist-tag or unexpected npm commit before tagging", async () => {
  await assert.rejects(
    checkRelease(options, fixture({ latest: "0.0.20" })),
    /dist-tag latest points to 0\.0\.20/,
  );
  await assert.rejects(
    checkRelease(
      { ...options, "before-tag": true, commit: otherCommit },
      fixture(),
    ),
    /npm gitHead/,
  );
});

test("rejects a tarball that does not match the published integrity", async () => {
  await assert.rejects(
    checkRelease(options, fixture({ zip: "wrong artifact" })),
    /tarball integrity/,
  );
});

test("checks the peeled remote tag and rejects a draft release", async () => {
  const result = await checkRelease(options, fixture());
  assert.equal(result.commit, commit);
  assert.match(result.releaseUrl, /releases\/tag\/v0\.0\.21$/);
  await assert.rejects(
    checkRelease(options, fixture({ tagCommit: otherCommit })),
    /remote tag/,
  );
  await assert.rejects(
    checkRelease(options, fixture({ draft: true })),
    /draft/,
  );
});
