export type SiteEdition = 'cn' | 'global';

export const PLATFORM_DOMAINS = { cn: '*.magical-athlete-online.cn', global: '*.qiuh23.workers.dev' } as const;
export const EDITION_CAPABILITIES = {
  cn: { chatEnabled: false, codePrefix: 'A-' },
  global: { chatEnabled: true, codePrefix: 'C-' },
} as const;

type SiteBuild = { ok: boolean; distDir?: string; version?: string; entryUrl?: string };

export type DualSiteBuildManifest = { cn?: SiteBuild; global?: SiteBuild };
