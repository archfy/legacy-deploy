import type { Metadata } from 'next'
import { GeistSans } from 'geist/font/sans'
import { GeistMono } from 'geist/font/mono'
import localFont from 'next/font/local'
import './globals.css'

const playfair = localFont({
  src: './fonts/PlayfairDisplay.woff2',
  variable: '--font-display',
  display: 'swap',
})

const inter = localFont({
  src: './fonts/Inter.woff2',
  variable: '--font-inter',
  display: 'swap',
})

const firaCode = localFont({
  src: './fonts/FiraCode.woff2',
  variable: '--font-mono-data',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'BrandLegacy Members',
  description: 'Área exclusiva da mentoria BrandLegacy. Acesse seus módulos, aulas e materiais.',
  icons: {
    icon: [{ url: '/icon.jpg', type: 'image/jpeg' }],
    apple: [{ url: '/icon.jpg', type: 'image/jpeg' }],
    shortcut: '/icon.jpg',
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt-BR">
      <body className={`${GeistSans.variable} ${GeistMono.variable} ${playfair.variable} ${inter.variable} ${firaCode.variable} antialiased`}>
        {children}
      </body>
    </html>
  )
}
