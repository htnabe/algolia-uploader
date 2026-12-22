import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { parseArgs } from "node:util";
import semver from "semver";
import manifest from "../package.json" with { type: "json" };

const registry = "https://registry.npmjs.org";
const repository = new URL(manifest.repository.url).pathname
  .slice(1)
  .replace(/\.git$/, "");
const isCommit = (value) =>
  typeof value === "string" && /^[a-f0-9]{40}$/.test(value);
const requestOptions = () => ({
  cache: "no-store",
  signal: AbortSignal.timeout(15_000),
});

export async function checkRelease(
  options,
  {
    fetch: request = fetch,
    command = (program, args) =>
      execFileSync(program, args, { encoding: "utf8", timeout: 15_000 }),
  } = {},
) {
  const { "before-tag": beforeTag, "dist-tag": distTag, commit } = options;
  const version = options.version?.replace(/^v/, "");
  if (!version || !semver.valid(version)) {
    throw new Error("Provide an exact release version, for example 0.0.21.");
  }
  if ((beforeTag || commit !== undefined) && !isCommit(commit)) {
    throw new Error("Provide the full main merge SHA with --commit.");
  }
  if (beforeTag && !distTag) {
    throw new Error(
      "Provide the expected npm channel with --dist-tag before tagging.",
    );
  }

  const metadata = await request(
    `${registry}/${encodeURIComponent(manifest.name)}`,
    requestOptions(),
  );
  if (!metadata.ok) {
    throw new Error(
      `Could not read npm package metadata: HTTP ${metadata.status}.`,
    );
  }
  const packument = await metadata.json();
  const published = packument.versions?.[version];
  if (!published) {
    throw new Error(`${manifest.name}@${version} is not visible on npm.`);
  }
  const actualDistTag = packument["dist-tags"]?.[distTag];
  if (distTag && actualDistTag !== version) {
    throw new Error(
      `npm dist-tag ${distTag} points to ${actualDistTag ?? "(missing)"}, not ${version}.`,
    );
  }
  const { gitHead, dist } = published;
  if (!isCommit(gitHead) || (commit && gitHead !== commit)) {
    throw new Error(
      `Unexpected npm gitHead: ${gitHead ?? "(missing)"}${commit ? `; expected ${commit}` : ""}.`,
    );
  }

  const tarball = new URL(dist?.tarball ?? registry);
  if (tarball.origin !== registry || !dist?.integrity?.startsWith("sha512-")) {
    throw new Error(
      "npm did not report a registry tarball with SHA-512 integrity.",
    );
  }
  // Avoid a cached 404 from an earlier request made before publication.
  tarball.searchParams.set("verify", gitHead);
  const artifact = await request(tarball.href, {
    ...requestOptions(),
    redirect: "error",
  });
  if (!artifact.ok) {
    throw new Error(`npm tarball is not available: HTTP ${artifact.status}.`);
  }
  const digest = createHash("sha512")
    .update(Buffer.from(await artifact.arrayBuffer()))
    .digest("base64");
  if (`sha512-${digest}` !== dist.integrity) {
    throw new Error(
      "npm tarball integrity does not match the published metadata.",
    );
  }

  if (beforeTag) {
    return { commit: gitHead };
  }

  const tag = `v${version}`;
  const tagRef = `refs/tags/${tag}`;
  const entries = new Map(
    command("git", [
      "ls-remote",
      "--tags",
      manifest.repository.url,
      tagRef,
      `${tagRef}^{}`,
    ])
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split("\t").reverse()),
  );
  const remoteCommit = entries.get(`${tagRef}^{}`) ?? entries.get(tagRef);
  if (remoteCommit !== gitHead) {
    throw new Error(
      `Unexpected remote tag ${tag}: ${remoteCommit ?? "(missing)"}; npm gitHead is ${gitHead}.`,
    );
  }
  const release = JSON.parse(
    command("gh", [
      "release",
      "view",
      tag,
      "--repo",
      repository,
      "--json",
      "tagName,isDraft,isPrerelease,url",
    ]),
  );
  if (
    release.tagName !== tag ||
    release.isDraft !== false ||
    release.isPrerelease !== Boolean(semver.prerelease(version)) ||
    !release.url
  ) {
    throw new Error(
      `GitHub Release ${tag} has an unexpected tag, draft, or prerelease state.`,
    );
  }
  return { commit: gitHead, releaseUrl: release.url };
}

if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      allowPositionals: true,
      options: {
        "before-tag": { type: "boolean" },
        commit: { type: "string" },
        "dist-tag": { type: "string" },
      },
    });
    if (positionals.length !== 1) {
      throw new Error(
        "Usage: npm run check:release -- <version> [--dist-tag <channel>] [--before-tag --commit <main-sha>]",
      );
    }
    const { commit, releaseUrl } = await checkRelease({
      ...values,
      version: positionals[0],
    });
    console.log(`npm package and tarball verified at ${commit}`);
    if (releaseUrl) console.log(`GitHub Release verified: ${releaseUrl}`);
  } catch (error) {
    console.error(`Release check failed: ${error.message}`);
    process.exitCode = 1;
  }
}
