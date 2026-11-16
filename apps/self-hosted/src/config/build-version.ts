/** A dev build's suffix after `<package version>-dev.`: a semver pre-release identifier. */
const DEV_BUILD_ID = /^[0-9A-Za-z.-]+$/;

/**
 * The version a build shows and its image is labelled with: package.json's, or a dev
 * build's `<package version>-dev.<id>`. Anything else fails the build, so neither can drift from
 * package.json, which the release checks its tag against.
 */
export const resolveDashboardVersion = (packageVersion: string, override: string | undefined) => {
  if (!override || override === packageVersion) {
    return packageVersion;
  }
  const devPrefix = `${packageVersion}-dev.`;
  if (override.startsWith(devPrefix) && DEV_BUILD_ID.test(override.slice(devPrefix.length))) {
    return override;
  }
  throw new Error(
    `DASHBOARD_VERSION '${override}' is neither ${packageVersion} nor a dev build of it (${devPrefix}<id>).`
  );
};
