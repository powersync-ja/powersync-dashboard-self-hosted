import { describe, expect, it } from 'vitest';
import { resolveDashboardVersion } from '~/config/build-version';

describe('Build version', () => {
  it.each([
    ['unset', undefined],
    ['empty', ''],
    ['the package version', '0.1.0']
  ])('builds the package version when the override is %s', (_case, override) => {
    expect(resolveDashboardVersion('0.1.0', override)).toBe('0.1.0');
  });

  it('builds a dev build of the package version', () => {
    expect(resolveDashboardVersion('0.1.0', '0.1.0-dev.20261026143012')).toBe('0.1.0-dev.20261026143012');
  });

  it.each([
    ['another version', '0.2.0'],
    ['a dev build of another version', '0.2.0-dev.20261026143012'],
    ['another pre-release', '0.1.0-rc.1'],
    ['a dev build without an id', '0.1.0-dev.'],
    ['a dev build with an id that isn’t a pre-release identifier', '0.1.0-dev.a/b']
  ])('fails the build for %s', (_case, override) => {
    expect(() => resolveDashboardVersion('0.1.0', override)).toThrow(`DASHBOARD_VERSION '${override}'`);
  });
});
