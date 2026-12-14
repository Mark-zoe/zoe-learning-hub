import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Zoe Learning Hub | Learn with purpose. Score with confidence.', template: '%s | Zoe Learning Hub' },
  description: 'A focused JAMB UTME learning hub for Nigerian students. Study structured lessons, practise with quizzes and track real academic progress.',
  applicationName: 'Zoe Learning Hub',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="en-NG"><body>{children}</body></html>; }
