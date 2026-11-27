import { describe, expect, it } from 'vitest';
import { CLIENT_SDK_LANGUAGE_CONFIGS, type ClientSdkLanguage } from '../../src/client-sdk-setup/client-sdk-languages';

// The file names are the ones the docs give each snippet (its code block title in
// snippets/client-connection/ in the docs repo), so a copied file matches the docs page and the
// imports between the two files resolve. The package doesn't publish them, so they are listed here.
const EXPECTED: Record<
  ClientSdkLanguage,
  { id: string; authenticator: string; uploader: string; supabase?: [authenticator: string, uploader: string] }
> = {
  typescript: {
    id: 'typescript',
    authenticator: 'PowerSyncAuthenticator.ts',
    uploader: 'PowerSyncUploader.ts',
    supabase: ['SupabaseAuthenticator.ts', 'SupabaseUploader.ts']
  },
  dart: {
    id: 'dart',
    authenticator: 'lib/powersync_authenticator.dart',
    uploader: 'lib/powersync_uploader.dart',
    supabase: ['lib/supabase_authenticator.dart', 'lib/supabase_uploader.dart']
  },
  dotNet: {
    id: 'dotnet',
    authenticator: 'PowerSyncAuthenticator.cs',
    uploader: 'PowerSyncUploader.cs',
    supabase: ['SupabaseAuthenticator.cs', 'SupabaseUploader.cs']
  },
  dotNetClass: {
    id: 'dotnet',
    authenticator: 'PowerSyncAuthenticator.cs',
    uploader: 'PowerSyncUploader.cs',
    supabase: ['SupabaseAuthenticator.cs', 'SupabaseUploader.cs']
  },
  javascript: {
    id: 'javascript',
    authenticator: 'PowerSyncAuthenticator.js',
    uploader: 'PowerSyncUploader.js',
    supabase: ['SupabaseAuthenticator.js', 'SupabaseUploader.js']
  },
  javascriptLegacy: {
    id: 'javascript',
    authenticator: 'PowerSyncAuthenticator.js',
    uploader: 'PowerSyncUploader.js',
    supabase: ['SupabaseAuthenticator.js', 'SupabaseUploader.js']
  },
  kotlin: {
    id: 'kotlin',
    authenticator: 'PowerSyncAuthenticator.kt',
    uploader: 'PowerSyncUploader.kt',
    supabase: ['SupabaseAuthenticator.kt', 'SupabaseUploader.kt']
  },
  'react-native': {
    id: 'react-native',
    authenticator: 'PowerSyncAuthenticator.ts',
    uploader: 'PowerSyncUploader.ts',
    supabase: ['SupabaseAuthenticator.ts', 'SupabaseUploader.ts']
  },
  rust: { id: 'rust', authenticator: 'src/authenticator.rs', uploader: 'src/uploader.rs' },
  swift: {
    id: 'swift',
    authenticator: 'PowerSyncAuthenticator.swift',
    uploader: 'PowerSyncUploader.swift',
    supabase: ['SupabaseAuthenticator.swift', 'SupabaseUploader.swift']
  }
};

describe('client SDK language snippets', () => {
  it.each(CLIENT_SDK_LANGUAGE_CONFIGS.map((config) => [config.key, config] as const))(
    '%s uses the docs’ snippets and file names',
    (key, { snippets }) => {
      const expected = EXPECTED[key];
      const [supabaseAuthenticator, supabaseUploader] = expected.supabase ?? [];

      expect(snippets).toEqual({
        customAuthenticator: {
          kind: 'authenticator',
          id: `custom/${expected.id}`,
          fileName: expected.authenticator
        },
        referenceUploader: {
          kind: 'uploader',
          id: `reference-write-endpoint/${expected.id}`,
          fileName: expected.uploader
        },
        ...(supabaseAuthenticator && {
          supabaseAuthenticator: {
            kind: 'authenticator',
            id: `supabase/${expected.id}`,
            fileName: supabaseAuthenticator
          },
          supabaseUploader: { kind: 'uploader', id: `supabase/${expected.id}`, fileName: supabaseUploader }
        })
      });
    }
  );
});
