import type { Metadata } from 'next';
import './styles.css';

export const metadata: Metadata = {
  title: 'ChessCard — Your game, in profile',
  description: 'A clear evidence summary of your recent Chess.com Rapid games.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
