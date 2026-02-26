import { Inter, JetBrains_Mono } from 'next/font/google'
import './globals.css';
import { ToastProvider } from '@/context/toast-context';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
})

export const metadata = {
  title: 'IDnP GLOBAL LOGISTICS INC. | A/R & A/P Monitoring',
  description: 'Internal monitoring system for Accounts Receivable and Accounts Payable.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[#f8f9fa] text-slate-900 antialiased" suppressHydrationWarning>
        <ToastProvider>
          {children}
        </ToastProvider>
      </body>
    </html>
  );
}
