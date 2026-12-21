import "./globals.css";

export const metadata = {
  title: "SwarScreen | Voice screening",
  description: "Answer three hiring questions by voice or text in Hindi or English.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
