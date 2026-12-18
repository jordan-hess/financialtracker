'use client'

// Next.js wraps each route in an error boundary that renders this component.
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-gray-300">
        Your data is safe. It is stored in this browser and wasn&apos;t changed. Try again, and if this keeps
        happening, download a backup from the &ldquo;Your data&rdquo; section once the page loads.
      </p>
      <p className="break-all text-xs text-gray-400">{error.message}</p>
      <button type="button" className="btn-primary" onClick={reset}>
        Try again
      </button>
    </main>
  )
}
