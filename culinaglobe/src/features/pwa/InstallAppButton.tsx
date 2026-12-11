'use client';

import { Download } from 'lucide-react';
import { openInstallSheet, useInstallPath } from './installStore';

/** "Install the CulinaGlobe app" in the footer. Opens the install card. Hidden once installed. */
export function InstallAppButton() {
  const path = useInstallPath();
  if (path === 'none') return null;
  return (
    <button
      type="button"
      onClick={openInstallSheet}
      className="text-text-muted hover:text-accent inline-flex items-center gap-1.5 text-[12.5px] transition-colors"
    >
      <Download size={13} aria-hidden /> Install the CulinaGlobe app
    </button>
  );
}
