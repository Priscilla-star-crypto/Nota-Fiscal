import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'NotaMEI — Emitente MEI Moderno',
  description:
    'Emissor de NFS-e Padrão Nacional, consulta automática de CNPJ/CEP, termômetro do limite anual MEI e controle de guias DAS.',
  openGraph: {
    title: 'NotaMEI — Emitente MEI Moderno',
    description:
      'Emissor de NFS-e Padrão Nacional, consulta automática de CNPJ/CEP, termômetro do limite anual MEI e controle de guias DAS.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'NotaMEI — Emitente MEI Moderno',
    description:
      'Emissor de NFS-e Padrão Nacional, consulta automática de CNPJ/CEP, termômetro do limite anual MEI e controle de guias DAS.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body
        className="min-h-screen bg-[#f8f9ff] text-[#0b1c30] font-sans antialiased selection:bg-[#006948]/15 selection:text-[#006948]"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
