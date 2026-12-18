// The disclaimer strip at the very top of every page. It says the app is a
// demo with invented data. Closing it hides it until the next page load,
// because this copy keeps nothing between loads.

'use client';

import { Info, X } from 'lucide-react';
import { useState } from 'react';

export default function DemoBanner() {
  const [open, setOpen] = useState(true);
  if (!open) return null;
  return (
    <div className="disclaimer" role="note">
      <Info className="disclaimer-icon" size={18} strokeWidth={2.2} aria-hidden="true" />
      <span>For demo purposes only. All names, companies and data in this app are made up.</span>
      <button type="button" className="disclaimer-close" aria-label="Close this notice" onClick={() => setOpen(false)}>
        <X size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </div>
  );
}
