import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import TopNav from '@/components/TopNav';
import { Toaster } from 'react-hot-toast';

export const metadata: Metadata = {
  title: 'AgriIntelligence AI — Enterprise Crop Yield & Climate Optimization',
  description: 'AI-powered agricultural intelligence platform combining crop history, soil chemistry, weather data, and machine learning to predict and optimize agricultural yields.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body className="flex h-screen overflow-hidden bg-[#060B14] text-slate-100">
        <Sidebar />
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          <TopNav />
          <main className="flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#0B1528',
              color: '#F8FAFC',
              border: '1px solid #1E3A5F',
              borderRadius: '12px',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
              fontSize: '13px',
            },
          }}
        />
      </body>
    </html>
  );
}
