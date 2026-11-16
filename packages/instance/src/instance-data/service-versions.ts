/**
 * @fileoverview Which PowerSync Service release each shared feature needs
 * @module instance-data/service-versions
 *
 * An app supporting a range of Service releases turns a feature's capability off, with the
 * release it needs as the reason, when its Service is older. That doesn't raise the app's own
 * minimum. An app that always runs the current Service passes `'current'`.
 */

import type { Capability, InstanceCapabilities } from './InstanceData';

/** A feature that may need a newer Service than an app's minimum: one of the capabilities. */
export type ServiceVersionedFeature = keyof InstanceCapabilities;

/** The Service release each feature first needs, as `major.minor.patch`. */
export type ServiceFeatureVersions = Partial<Record<ServiceVersionedFeature, string>>;

/**
 * The one table of features and the Service release each needs. A feature not listed works on
 * every Service an app supports. Empty while every feature works on the oldest supported release;
 * add an entry when a feature starts depending on a newer Service route or response field.
 */
export const SERVICE_FEATURE_VERSIONS: ServiceFeatureVersions = {};

export interface ServiceVersion {
  major: number;
  minor: number;
  patch: number;
  /** Whether it is a pre-release (`1.2.0-dev.1`), which comes before the release it leads to */
  isPreRelease?: boolean;
}

const SERVICE_VERSION_PATTERN = /^v?(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?(\+[0-9A-Za-z.-]+)?$/;

/** Reads a Service release (`1.28.0`, `v1.28.0`, `1.28.0-dev.1`), or `null` when it isn't one. */
export const parseServiceVersion = (version: string): ServiceVersion | null => {
  const match = SERVICE_VERSION_PATTERN.exec(version.trim());
  if (!match) {
    return null;
  }
  const [, major, minor, patch, preRelease] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    ...(preRelease ? { isPreRelease: true } : {})
  };
};

const compareServiceVersions = (a: ServiceVersion, b: ServiceVersion) =>
  a.major - b.major ||
  a.minor - b.minor ||
  a.patch - b.patch ||
  // A pre-release sorts before its release.
  Number(!a.isPreRelease) - Number(!b.isPreRelease);

/** Whether `version` is `minimum` or a later release. An unreadable version never is. */
export const isServiceVersionAtLeast = (version: string, minimum: string): boolean => {
  const parsedVersion = parseServiceVersion(version);
  const parsedMinimum = parseServiceVersion(minimum);
  if (!parsedVersion || !parsedMinimum) {
    return false;
  }
  return compareServiceVersions(parsedVersion, parsedMinimum) >= 0;
};

/** `v1.31` for a minor release, `v1.30.2` for a patch, and a pre-release in full (`v0.0.0-dev-20261015`). */
export const formatServiceVersion = (version: string) => {
  const parsed = parseServiceVersion(version);
  if (!parsed) {
    return version;
  }
  if (parsed.isPreRelease) {
    return `v${version.trim().replace(/^v/, '')}`;
  }
  const minor = `v${parsed.major}.${parsed.minor}`;
  return parsed.patch === 0 ? minor : `${minor}.${parsed.patch}`;
};

/**
 * Whether the Service the app runs against has the release `feature` needs. A feature the table
 * doesn't list is available whatever the version. For a listed feature, an unreadable or missing
 * version is `unknown`, which never implies support.
 */
export const resolveServiceVersionCapability = (
  feature: ServiceVersionedFeature,
  serviceVersion: string | 'current' | undefined,
  table: ServiceFeatureVersions = SERVICE_FEATURE_VERSIONS
): Capability => {
  const required = table[feature];
  if (serviceVersion === 'current' || !required) {
    return { status: 'available' };
  }
  if (serviceVersion === undefined || !parseServiceVersion(serviceVersion)) {
    return { status: 'unknown', reason: 'The PowerSync Service version could not be determined.' };
  }
  if (!isServiceVersionAtLeast(serviceVersion, required)) {
    return { status: 'unavailable', reason: `Requires PowerSync Service ${formatServiceVersion(required)}` };
  }
  return { status: 'available' };
};
