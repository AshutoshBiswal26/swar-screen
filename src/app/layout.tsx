import "./globals.css";
export const metadata = {
  title: "SwarScreen | Find jobs and apply by voice",
  description:
    "Search jobs, build a résumé, apply and interview by voice or text in English and Hindi. Recruiters can post openings and review applications.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
