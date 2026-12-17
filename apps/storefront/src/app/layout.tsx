import type { Metadata } from 'next';
import { StorefrontProvider } from '@/context/StorefrontContext';
import { Header } from '@/components/Header';
import { ConsentBanner } from '@/components/ConsentBanner';
import { TelemetryInspector } from '@/components/TelemetryInspector';
import './globals.css';

export const metadata: Metadata = {
  title: 'CreatorMerch Telemetry Lab — Redbubble & TeePublic Instrumentation Demo',
  description:
    'Typed TypeScript Telemetry SDK, Consent Mode v2 firewall, 1st-party proxy, Server CAPI deduplication, and CWV profiling prototype.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <StorefrontProvider>
          <Header />
          <main className="main-shell">{children}</main>
          <ConsentBanner />
          <TelemetryInspector />
        </StorefrontProvider>
      </body>
    </html>
  );
}
