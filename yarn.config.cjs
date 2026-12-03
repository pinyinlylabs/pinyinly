/// <reference types="node" />

const { defineConfig } = require("@yarnpkg/types");
const { parseSyml } = require("@yarnpkg/parsers");
const fs = require("node:fs/promises");
const { glob } = require("@pinyinly/lib/fs");
const YAML = require("yaml");

const semver = require("semver");

/**
 * @typedef {import('@yarnpkg/types').Yarn.Constraints.Workspace} Workspace
 * @typedef {import('@yarnpkg/types').Yarn.Constraints.Dependency} Dependency
 * @typedef {import('@yarnpkg/types').Yarn.Constraints.Context} Context
 */

/**
 * This rule checks that Moon's toolchain versions match Yarn's. It's *supposed*
 * to just work, but sometimes Renovate gets things out of sync so this is a
 * safety net.
 *
 * @param {Context} ctx
 */
async function enforceMoonToolchainVersion(ctx) {
  const toolchainYamlPath = `.moon/toolchains.yml`;
  const toolchainYaml = await fs.readFile(__dirname + "/" + toolchainYamlPath, {
    encoding: "utf-8",
  });
  const toolchainNodeVersion =
    /"(.+?)" # renovate: datasource=node-version depName=node versioning=node/.exec(
      toolchainYaml,
    )?.[1];
  const toolchainYarnVersion =
    /"(.+?)" # renovate: datasource=npm depName=@yarnpkg\/cli/.exec(
      toolchainYaml,
    )?.[1];

  const packageJsonPath = `package.json`;
  const packageJson = JSON.parse(
    await fs.readFile(__dirname + "/" + packageJsonPath, { encoding: "utf-8" }),
  );
  const packageNodeVersion = packageJson.engines.node;
  const packageYarnVersion = packageJson.packageManager.split("yarn@")[1];

  if (toolchainNodeVersion != packageNodeVersion) {
    reportRootError(
      ctx,
      `Node version mismatch: ${toolchainNodeVersion} (${toolchainYamlPath}) != ${packageNodeVersion} (${packageJsonPath})`,
    );
  }
  if (toolchainYarnVersion != packageYarnVersion) {
    reportRootError(
      ctx,
      `Yarn version mismatch: ${toolchainYarnVersion} (${toolchainYamlPath}) != ${packageYarnVersion} (${packageJsonPath})`,
    );
  }
}

/**
 * This rule checks that tool versions pinned in `.prototools` stay in sync
 * with the corresponding `packageManager` fields. Moon sets
 * `PROTO_AUTO_INSTALL=false` when running tasks, so any mismatch causes
 * `proto` to fail (e.g. `vercel build` running `pnpm` inside
 * `projects/app/api/`).
 *
 * @param {Context} ctx
 */
async function enforcePrototoolsVersions(ctx) {
  const prototoolsPath = `.prototools`;
  const prototools = await fs.readFile(__dirname + "/" + prototoolsPath, {
    encoding: "utf-8",
  });
  const prototoolsPnpmVersion = /^pnpm\s*=\s*"([^"]+)"/m.exec(prototools)?.[1];
  const prototoolsYarnVersion = /^yarn\s*=\s*"([^"]+)"/m.exec(prototools)?.[1];

  const apiPackageJsonPath = `projects/app/api/package.json`;
  const apiPackageJson = JSON.parse(
    await fs.readFile(__dirname + "/" + apiPackageJsonPath, {
      encoding: "utf-8",
    }),
  );
  const apiPnpmVersion = apiPackageJson.packageManager?.split("pnpm@")[1];

  const rootPackageJsonPath = `package.json`;
  const rootPackageJson = JSON.parse(
    await fs.readFile(__dirname + "/" + rootPackageJsonPath, {
      encoding: "utf-8",
    }),
  );
  const rootYarnVersion = rootPackageJson.packageManager?.split("yarn@")[1];

  if (
    prototoolsPnpmVersion == null ||
    apiPnpmVersion == null ||
    prototoolsPnpmVersion !== apiPnpmVersion
  ) {
    reportRootError(
      ctx,
      `pnpm version mismatch: ${prototoolsPnpmVersion} (${prototoolsPath}) != ${apiPnpmVersion} (${apiPackageJsonPath})`,
    );
  }

  if (
    prototoolsYarnVersion == null ||
    rootYarnVersion == null ||
    prototoolsYarnVersion !== rootYarnVersion
  ) {
    reportRootError(
      ctx,
      `Yarn version mismatch: ${prototoolsYarnVersion} (${prototoolsPath}) != ${rootYarnVersion} (${rootPackageJsonPath})`,
    );
  }
}

/**
 * This rule will enforce that a workspace MUST depend on the same version of
 * a dependency as the one used by the other workspaces.
 *
 * @param {Context} context
 */
function enforceConsistentDependenciesAcrossTheProject({ Yarn }) {
  /** @type {Record<string, string>} */
  const preferredVersions = {}; // The version to keep.

  for (const dependency of Yarn.dependencies()) {
    if (dependency.type === `peerDependencies`) continue;

    // Pick the first version we see as the "preferred" version, otherwise when
    // there are 2 different dependencies we might just swap them and end up
    // with the same problem in reverse.
    preferredVersions[dependency.ident] ??= dependency.range;

    for (const otherDependency of Yarn.dependencies({
      ident: dependency.ident,
    })) {
      if (
        otherDependency.type === `peerDependencies` ||
        otherDependency.workspace === dependency.workspace
      )
        continue;

      dependency.update(preferredVersions[dependency.ident]);
    }
  }
}

/**
 * This rule will enforce that a the app API server and the app itself use
 * consistent versions of things. This seems like a sensible idea for things
 * like Sentry.
 *
 * @param {Context} context
 */
async function enforceConsistentAppPnpmAndYarnDependencies({ Yarn }) {
  // Read the pnpm-lock.yaml file and ensure that the dependencies are the same
  // as the ones in the yarn.lock file.
  const pnpmLock = await readPnpmLock();
  const pnpmDeps = pnpmLock.importers["."]?.dependencies;
  invariant(pnpmDeps != null);

  const appWorkspace = Yarn.workspace({ cwd: "projects/app" });
  invariant(appWorkspace != null);
  const appDeps = Yarn.dependencies({ workspace: appWorkspace });

  // Ensure that any app dependencies that are also declared in the API server have the
  // same versions. This isn't totally bulletproof because it doesn't account
  // for transitive packages.
  for (const appDep of appDeps) {
    const pnpmDep = pnpmDeps[appDep.ident];
    if (pnpmDep != null) {
      invariant(appDep.resolution != null);
      const pnpmVersion = semver.coerce(pnpmDep.version)?.version;
      if (appDep.resolution.version !== (pnpmVersion ?? pnpmDep.version)) {
        reportRootError(
          { Yarn },
          `projects/app dependency inconsistency (pnpm/yarn has locked different versions). Dependency ${appDep.ident} has different versions in ./api/pnpm-lock.yaml (${pnpmDep.version}) and ./yarn.lock (${appDep.resolution.version})`,
        );
      }
    }
  }
}

/**
 * Enforce only one version of a package.
 *
 * @param {Context} context
 * @param {RegExp[]} packagePatterns Glob patterns for packages to enforce a single version for.
 */
async function enforceSingleDependencyVersion({ Yarn }, packagePatterns) {
  /** @type Map<string, Set<string>> */
  const dependencyVersions = new Map();
  /** @type Map<string, Set<"yarn:${string}" | "pnpm:${string}">> */
  const dependencySources = new Map();

  // Read all pnpm dependencies (including transitive).
  {
    const pnpmLock = await readPnpmLock();
    for (const [key] of Object.entries(pnpmLock.packages)) {
      const match = /^(@?.+?)@(.+)$/.exec(key);
      invariant(
        match != null,
        `Could not extract package ident from pnpm ${key}`,
      );
      const [, packageIdent, version] = match;
      invariant(packageIdent != null && version != null);

      if (packagePatterns.some((pattern) => pattern.test(packageIdent))) {
        mapSetAdd(dependencyVersions, packageIdent, version);
        mapSetAdd(dependencySources, packageIdent, `pnpm:${version}`);
      }
    }
  }

  // Read all the Yarn dependencies (including transitive).
  {
    const yarnLock = await readYarnLock();

    for (const [key, value] of Object.entries(yarnLock)) {
      if (key === "__metadata") continue;
      invariant(!("cacheKey" in value));

      const match = /^(@?.+?)@(.+?):(.+)$/.exec(value.resolution);
      invariant(
        match != null,
        `Could not extract package ident from ${value.resolution} (key: ${key})`,
      );
      const [, packageIdent, protocol, version] = match;
      invariant(packageIdent != null && version != null);

      if (packagePatterns.some((pattern) => pattern.test(packageIdent))) {
        // Avoid double counting patched packages. Instead just keep the patch
        // version and delete the unpatched version. This would catch the case
        // where pnpm is using an unpatched version, but Yarn is using a
        // patched version.
        if (protocol === "patch") {
          const npmVersionMatch = /@npm%3A(.+?)#/.exec(version);
          invariant(
            npmVersionMatch != null,
            `Could not extract npm version from ${version} (key: ${key})`,
          );
          const [, npmVersion] = npmVersionMatch;
          invariant(npmVersion != null, `npmVersion is null for ${version}`);
          dependencyVersions.get(packageIdent)?.delete(npmVersion);
        }

        mapSetAdd(dependencyVersions, packageIdent, version);
        mapSetAdd(dependencySources, packageIdent, `yarn:${version}`);
      }
    }
  }

  // Finally check that there's only one version for each package.
  for (const [packageName, versions] of dependencyVersions) {
    if (versions.size > 1) {
      const sources = dependencySources.get(packageName);
      invariant(sources != null, `missing sources for package ${packageName}`);

      const errorMessage = `${packageName} has multiple versions (${[...sources].join(", ")})`;
      const dep = Yarn.dependency({ ident: packageName });
      if (dep != null) {
        dep.error(errorMessage);
      } else {
        // It's probably a pnpm-only package.
        reportRootError({ Yarn }, errorMessage);
      }
    }
  }
}

/**
 * Convenient helper for working with Map of Set values.
 *
 * @param {Map<string, Set<string>>} map
 * @param {string} key
 * @param {string} value
 */
function mapSetAdd(map, key, value) {
  const versions = map.get(key) ?? new Set();
  versions.add(value);
  map.set(key, versions);
}

/**
 * Yarn constraint function that ensures all packages with a specific scope have
 * the same non-fuzzy version.
 *
 * @param {Context} ctx
 * @param {string} scope
 */
function enforceScopedDependencyVersions({ Yarn }, scope) {
  // Get all dependencies with the specified scope
  const scopedDependencies = Yarn.dependencies().filter((dependency) =>
    dependency.ident.startsWith(scope),
  );

  // Get the highest version of the scoped dependencies
  const highestVersion = scopedDependencies
    .map((dependency) => semver.minVersion(dependency.range))
    .filter((version) => version != null)
    .sort(semver.rcompare)[0]
    ?.toString();
  invariant(highestVersion != null);

  // Update all dependencies with the specified scope to the unique version
  for (const dependency of scopedDependencies) {
    dependency.update(highestVersion);
  }
}

/**
 * @param {boolean} condition
 * @param {string} [message]
 * @returns {asserts condition}
 */
function invariant(condition, message) {
  if (!condition) {
    throw new Error(`invariant failed: ${message ?? "<no message>"}`);
  }
}

/**
 * This rule will enforce that `@types/<pkg>` dependencies are compatible with
 * the bare `<pkg>` dependency.
 *
 * It can be customized to allow more/less granular version matches, for example
 * `@types/react` should match the `major.minor` of `react`, but other packages
 * should just match the `major` because they're less maintained and have less
 * granular releases.
 *
 * @param {Context} ctx
 * @param {{ [identAtRange: string]: string }} [resolutions] Overrides e.g. `{
 * "eslint@^7": "~6.54.0" }` means allow `@types/eslint@~6.54.0` for `eslint@^7`
 */
function enforceStrictTypesCompatibility(ctx, resolutions = {}) {
  const { Yarn } = ctx;
  const unseen = new Set(Object.keys(resolutions));

  for (const dependency of Yarn.dependencies()) {
    if (dependency.type === `peerDependencies`) continue;
    if (dependency.ident.startsWith(`@types/`)) continue;

    for (const typesDependency of Yarn.dependencies({
      ident: typesPackageIdent(dependency.ident),
    })) {
      if (typesDependency.type === `peerDependencies`) continue;

      const identAtRange = `${dependency.ident}@${dependency.range}`;
      unseen.delete(identAtRange);

      let expectedTypesRange =
        resolutions[identAtRange] ?? rangeMatchingMinor(dependency.range);

      typesDependency.update(expectedTypesRange);
    }
  }

  // To avoid accidentally keeping cruft around after packages have been
  // updated, ensure that all rules were used.
  if (unseen.size > 0)
    reportRootError(
      ctx,
      `Unused enforceStrictTypesCompatibility(…, resolutions) keys: ${Array.from(unseen).join(",")}`,
    );
}

/**
 * This rule will enforce that there are no unused Yarn patches in
 * .yarn/patches/. It works by checking the yarn.lock file and seeing which
 * patches are used, and then comparing that to the filesystem.
 *
 * @param {Context} ctx
 */
async function enforceAllPatchesAreUsed(ctx) {
  const yarnLock = await readYarnLock();

  const usedPatchPaths = new Set();

  for (const [key, value] of Object.entries(yarnLock)) {
    if (key === "__metadata") continue;
    invariant(!("cacheKey" in value));
    const x = /#~\/(\.yarn\/patches\/@?[a-z0-9-.]+\.patch)/g.exec(
      value.resolution,
    );
    if (x != null) {
      for (const patchPath of x.slice(1)) {
        usedPatchPaths.add(patchPath);
      }
    }
  }

  for (const path of await glob(`.yarn/patches/*.patch`)) {
    if (!usedPatchPaths.has(path)) {
      reportRootError(ctx, `Unused patch: ${path}`);
    }
  }
}

/**
 * Return the corresponding `@types/` package for a given package.
 *
 * @param {string} packageIdent
 */
function typesPackageIdent(packageIdent) {
  return `@types/${packageIdent.replace("/", "__").replace("@", "")}`;
}

/**
 * Return a semver range that matches the major and minor for a given range.
 *
 * @param {string} range
 */
function rangeMatchingMinor(range) {
  const version = semver.minVersion(range);
  if (version === null) {
    throw new Error(`Could not evalute semver.minVersion(${range})`);
  }
  // Using `1.1.x` style instead of `~1.1.0` because it's more intuitive. The
  // tilde rules are complicated (e.g. ~1.1.0 is different to ~1.1).
  return `${version.major}.${version.minor}.x`;
}

/**
 * @param {Context} context
 * @param {string} message
 */
function reportRootError({ Yarn }, message) {
  const rootWorkspace = Yarn.workspace({ cwd: "." });
  if (rootWorkspace === null) {
    throw new Error("Could not find root workspace");
  }
  rootWorkspace.error(message);
}

/**
 * @typedef {Record<string, { resolution: string; version: string } | { cacheKey: string }>} YarnLock
 */

/**
 * @returns {Promise<YarnLock>}
 */
async function readYarnLock() {
  return parseSyml(
    await fs.readFile(__dirname + "/yarn.lock", { encoding: "utf-8" }),
  );
}

/**
 * @returns {Promise<{
 *  lockFileVersion: number;
 *  importers: Record<string, {
 *    dependencies: Record<string, {
 *      resolution: string;
 *      version: string;
 *    }>;
 *  }>;
 *  packages: Record<string, {
 *   resolution: string;
 *   engines?: Record<string, string>;
 *   peerDependencies?: Record<string, string>;
 *  }>;
 *  settings: {
 *    autoInstallPeers?: boolean;
 *    excludeLinksFromLockfile?: boolean;
 *  };
 *  snapshots: Record<string, unknown>;
 * }>}
 */
async function readPnpmLock() {
  const pnpmLock = await fs.readFile(
    __dirname + "/projects/app/api/pnpm-lock.yaml",
    { encoding: "utf-8" },
  );

  const docs = YAML.parseAllDocuments(pnpmLock).map((doc) => {
    if (doc.errors.length > 0) {
      throw doc.errors[0];
    }
    return doc.toJS();
  });

  const projectDoc = docs.find(
    (doc) => doc?.importers?.["."]?.dependencies != null,
  );
  invariant(
    projectDoc != null,
    "Could not find project dependencies document in projects/app/api/pnpm-lock.yaml",
  );
  return projectDoc;
}

/**
 * @type {import('@yarnpkg/types').Yarn.Config}
 */
module.exports = defineConfig({
  async constraints(ctx) {
    await enforceAllPatchesAreUsed(ctx);
    enforceConsistentDependenciesAcrossTheProject(ctx);
    enforceScopedDependencyVersions(ctx, `@trpc/`);
    enforceStrictTypesCompatibility(ctx, {
      "color@^5.0.0": "4.x || 5.x",
      "debug@^4.3.7": "^4 <=4.3.x",
      // @types/fontkit is only published up to 2.0.x.
      "fontkit@^3.0.0": "2.0.x",
      "lodash@^4.18.1": "^4 <=4.18.x",
      "react@19.3.0": "19.3.x",
      // The assets-registry type stub is only published at 0.84.0, not alongside RN 0.88.
      "@react-native/assets-registry@0.88.0": "^0",
      "pg@^8.20.0":
        "patch:@types/pg@npm%3A8.20.0#~/.yarn/patches/@types-pg-npm-8.20.0-970b246b83.patch",
      "ws@^8.17.1": "^8 <=8.17.x",
      "yargs@^18.0.0": "^17 <=17.x",
    });
    await enforceMoonToolchainVersion(ctx);
    await enforcePrototoolsVersions(ctx);
    await enforceConsistentAppPnpmAndYarnDependencies(ctx);
    await enforceSingleDependencyVersion(ctx, [
      /^@aws-sdk\//,
      /^@expo\//,
      // Sentry RN 8.28.0 uses CLI 3.8.0, while its bundler-plugins 10.75.2 dependency
      // requires CLI ^2.58.6. Those incompatible majors include platform-specific binaries,
      // so allow both until Sentry aligns them while enforcing one version for other Sentry packages.
      /^@sentry\/(?!cli(?:-|$))/,
      /^@tanstack\//,
      /^@vercel\//,
      /^expo-/,
      /^react-native$/,
    ]);
  },
});
