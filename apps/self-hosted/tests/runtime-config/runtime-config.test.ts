import { describe, expect, it } from 'vitest';
import { documentTitle, readRuntimeConfig } from '~/config/runtime-config';

describe('Runtime configuration', () => {
  it('reads the public client URL the container wrote', () => {
    expect(readRuntimeConfig({ clientUrl: 'https://sync.example.com', skipServiceVersionCheck: false })).toEqual({
      clientUrl: 'https://sync.example.com',
      skipServiceVersionCheck: false
    });
  });

  it.each([
    ['missing', undefined],
    ['not an object', 'https://sync.example.com'],
    ['without the client URL', {}],
    ['with a client URL that isn’t a URL', { clientUrl: 'sync.example.com' }],
    ['with a client URL that isn’t http(s)', { clientUrl: 'javascript:alert(1)' }]
  ])('reads configuration %s as no client URL', (_case, value) => {
    expect(readRuntimeConfig(value)).toMatchObject({ clientUrl: '' });
  });

  it('skips the Service version check only when the container says so', () => {
    expect(readRuntimeConfig({ clientUrl: '', skipServiceVersionCheck: true })).toMatchObject({
      skipServiceVersionCheck: true
    });
  });

  it.each([
    ['missing', undefined],
    ['without the flag', { clientUrl: 'https://sync.example.com' }],
    ['with the flag as a string', { clientUrl: 'https://sync.example.com', skipServiceVersionCheck: 'true' }]
  ])('checks the Service version with configuration %s', (_case, value) => {
    expect(readRuntimeConfig(value)).toMatchObject({ skipServiceVersionCheck: false });
  });

  it('keeps a valid client URL when the flag is malformed', () => {
    expect(readRuntimeConfig({ clientUrl: 'https://sync.example.com', skipServiceVersionCheck: 1 })).toEqual({
      clientUrl: 'https://sync.example.com',
      skipServiceVersionCheck: false
    });
  });
});

describe('Document title', () => {
  it('leads with the client URL’s host, as the header shows it', () => {
    expect(documentTitle({ clientUrl: 'https://sync.example.com:8443/path' })).toBe(
      'sync.example.com:8443 | PowerSync Dashboard'
    );
  });

  it('names only the dashboard without a client URL', () => {
    expect(documentTitle({ clientUrl: '' })).toBe('PowerSync Dashboard');
  });
});
