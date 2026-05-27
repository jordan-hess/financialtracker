import './globals.css'

export const metadata = {
  title: 'Budget Tracker',
  description: 'Personal budget tracker — track your income and expenses',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
