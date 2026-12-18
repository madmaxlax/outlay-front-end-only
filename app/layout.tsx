// The frame around every page: the header with the app's name and the
// "View as" picker, then the page itself.

import Link from 'next/link';
import { Suspense } from 'react';
import type { ReactNode } from 'react';
import CardFeed from '../components/CardFeed.tsx';
import DemoBanner from '../components/DemoBanner.tsx';
import ViewAsSwitcher from '../components/ViewAsSwitcher.tsx';
import './globals.css';

// The icon is an empty one, so the browser does not ask the server for a favicon.
// The description and app/opengraph-image.png make the preview card when a link is shared.
const description =
  'Outlay is a demo expense app. Card purchases arrive from a simulated card feed, employees add details, and managers approve against a monthly team budget. All names and data are made up, and everything runs in your browser.';

export const metadata = {
  metadataBase: new URL('https://outlay-expenses.bcgxdemos.com'),
  title: 'Outlay, a demo expense app',
  description,
  icons: { icon: 'data:,' },
  openGraph: { type: 'website', siteName: 'Outlay', title: 'Outlay, a demo expense app', description, url: '/' },
  twitter: { card: 'summary_large_image', title: 'Outlay, a demo expense app', description },
};

// The picker and the views read ?user= from the address. Next.js asks for a
// Suspense boundary around anything that does, so it can build the rest ahead of time.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <DemoBanner />
        <header className="top">
          <Link className="brand" href="/">
            <svg className="brand-mark" viewBox="0 0 28 28" aria-hidden="true">
              <rect width="28" height="28" rx="6" fill="#16181d" />
              <path d="M9.5 18.5l9-9M11.5 9.5h7v7" fill="none" stroke="#ff8a4c" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="brand-name">Outlay</span>
            <span className="brand-customer">Northwind Traders</span>
          </Link>
          <Suspense>
            <ViewAsSwitcher />
          </Suspense>
        </header>
        <div className="demo-bar">
          <span>Demo. Everything lives in this browser tab, and a reload starts over from the sample data.</span>
          <Suspense>
            <CardFeed />
          </Suspense>
        </div>
        <main>
          <Suspense>{children}</Suspense>
        </main>
      </body>
    </html>
  );
}
