import { describe, expect, it } from 'vitest';
import {
  formatServiceVersion,
  isServiceVersionAtLeast,
  parseServiceVersion,
  resolveServiceVersionCapability
} from '../../src/instance-data/service-versions';

describe('Service versions', () => {
  it.each([
    ['1.28.0', { major: 1, minor: 28, patch: 0 }],
    ['v1.28.3', { major: 1, minor: 28, patch: 3 }],
    ['1.28.0-dev.4', { major: 1, minor: 28, patch: 0, isPreRelease: true }],
    ['1.28.0+build.7', { major: 1, minor: 28, patch: 0 }],
    [' 2.0.1 ', { major: 2, minor: 0, patch: 1 }]
  ])('reads %s', (version, expected) => {
    expect(parseServiceVersion(version)).toEqual(expected);
  });

  it.each(['', 'latest', '1.28', '1..2', 'one.two.three'])('reads %j as no version', (version) => {
    expect(parseServiceVersion(version)).toBeNull();
  });

  it.each([
    ['1.28.0', '1.28.0', true],
    ['1.28.1', '1.28.0', true],
    ['1.29.0', '1.28.5', true],
    ['2.0.0', '1.99.99', true],
    ['1.27.9', '1.28.0', false],
    ['0.30.0', '1.0.0', false],
    // A pre-release comes before its release, so it doesn't meet a minimum of that release.
    ['1.28.0-dev.1', '1.28.0', false],
    ['1.28.1-dev.1', '1.28.0', true],
    ['not-a-version', '1.0.0', false]
  ])('%s is at least %s: %s', (version, minimum, expected) => {
    expect(isServiceVersionAtLeast(version, minimum)).toBe(expected);
  });

  it.each([
    ['1.31.0', 'v1.31'],
    ['v1.30.2', 'v1.30.2'],
    ['1.28.0+build.7', 'v1.28'],
    // A pre-release names its build, which the release it leads to doesn't say.
    ['0.0.0-dev-20261015111918', 'v0.0.0-dev-20261015111918'],
    ['v1.28.0-rc.1', 'v1.28.0-rc.1'],
    ['nightly', 'nightly']
  ])('shows %s as %s', (version, expected) => {
    expect(formatServiceVersion(version)).toBe(expected);
  });

  describe('feature capability from the version table', () => {
    const table = { reprocess: '1.30.2' };

    it('is available for a feature the table does not list, whatever the version', () => {
      expect(resolveServiceVersionCapability('validateSyncConfig', '1.28.0', table)).toEqual({ status: 'available' });
      expect(resolveServiceVersionCapability('validateSyncConfig', undefined, table)).toEqual({ status: 'available' });
      expect(resolveServiceVersionCapability('validateSyncConfig', 'nightly', table)).toEqual({ status: 'available' });
    });

    it('is available once the Service reaches the version the feature needs', () => {
      expect(resolveServiceVersionCapability('reprocess', '1.30.2', table)).toEqual({ status: 'available' });
      expect(resolveServiceVersionCapability('reprocess', '1.31.0', table)).toEqual({ status: 'available' });
    });

    it('is unavailable below that version, naming the release it needs', () => {
      expect(resolveServiceVersionCapability('reprocess', '1.30.1', table)).toEqual({
        status: 'unavailable',
        reason: 'Requires PowerSync Service v1.30.2'
      });
      expect(resolveServiceVersionCapability('schema', '1.30.1', { schema: '1.31.0' })).toEqual({
        status: 'unavailable',
        reason: 'Requires PowerSync Service v1.31'
      });
    });

    it('is unknown for a listed feature when the Service version cannot be read', () => {
      expect(resolveServiceVersionCapability('reprocess', undefined, table)).toMatchObject({ status: 'unknown' });
      expect(resolveServiceVersionCapability('reprocess', 'nightly', table)).toMatchObject({ status: 'unknown' });
    });

    it('is available for an app that always runs the current Service', () => {
      expect(resolveServiceVersionCapability('reprocess', 'current', table)).toEqual({ status: 'available' });
    });
  });
});
