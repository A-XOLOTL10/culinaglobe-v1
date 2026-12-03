import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEGAL_DOCS, getLegalDoc } from '../legal';

describe('legal documents', () => {
  it('live at top-level addresses that no other page uses', () => {
    // /privacy, /terms … sit beside real routes like /recipes; a clash would
    // be a build error at best and a hidden page at worst.
    const appDir = join(process.cwd(), 'src/app');
    const routes = new Set(readdirSync(appDir));
    for (const doc of LEGAL_DOCS) expect(routes.has(doc.slug)).toBe(false);
  });

  it('privacy notice covers what Google verification checks for', () => {
    const privacy = JSON.stringify(getLegalDoc('privacy'));
    for (const must of [
      'Google API Services User Data Policy, including the Limited Use requirements',
      'name, email address',
      'do not sell',
      'Supabase',
      'Delete my account',
      'cg_consent',
      'How long we keep',
      'Children',
      // YouTube API Services Developer Policies, section III.A
      'uses YouTube API Services',
      'https://policies.google.com/privacy',
      'https://www.youtube.com/t/terms',
    ]) {
      expect(privacy).toContain(must);
    }
  });

  it('section anchors are unique (the cookie banner links to #cookies)', () => {
    for (const doc of LEGAL_DOCS) {
      const ids = doc.sections.map((s, i) => s.id ?? `s${i + 1}`);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(getLegalDoc('privacy')!.sections.some((s) => s.id === 'cookies')).toBe(true);
  });

  it('table rows match their column count', () => {
    for (const doc of LEGAL_DOCS) {
      for (const s of doc.sections) {
        for (const row of s.table?.rows ?? []) expect(row).toHaveLength(s.table!.columns.length);
      }
    }
  });
});
