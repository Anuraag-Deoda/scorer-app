import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster"
import { ThemeProvider } from "@/components/ui/theme-provider"

export const metadata: Metadata = {
  title: 'Cricket Clash Scorer',
  description: 'A modern cricket scoring application.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&family=PT+Sans:wght@400;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-body antialiased min-h-screen">
        <ThemeProvider 
          attribute="class" 
          defaultTheme="dark" 
          enableSystem={false}
          themes={[
            "light", 
            "dark", 
            "cricket-green", 
            "stadium-blue", 
            "sunset-orange", 
            "royal-purple", 
            "night-mode",
            "ocean-teal",
            "cherry-blossom",
            "forest-dark",
            "midnight-blue",
            "golden-hour",
            "neon-cyber",
            "autumn-leaves",
            "arctic-ice"
          ]}
        >
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
