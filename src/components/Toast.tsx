'use client'
import { useEffect, useRef } from 'react'

export type ToastMessage = {
  id: number
  message: string
  actionLabel?: string
  onAction?: () => void
  /** Milliseconds. Defaults to 5000. */
  duration?: number
}

type Props = { toast: ToastMessage | null; onDismiss: () => void }

/**
 * One toast at a time; a new one replaces the old. The timer pauses while the
 * toast is hovered or focused, so people who need longer can still reach Undo
 * (WCAG 2.2.1, timing adjustable).
 */
export default function Toast({ toast, onDismiss }: Props) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const remaining = useRef(0)
  const startedAt = useRef(0)

  const start = () => {
    clearTimeout(timer.current)
    startedAt.current = Date.now()
    timer.current = setTimeout(onDismiss, remaining.current)
  }
  const pause = () => {
    clearTimeout(timer.current)
    remaining.current -= Date.now() - startedAt.current
  }

  useEffect(() => {
    if (!toast) return
    remaining.current = toast.duration ?? 5000
    start()
    return () => clearTimeout(timer.current)
    // Restart only when a new toast arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast?.id])

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4"
    >
      {toast && (
        <div
          onMouseEnter={pause}
          onMouseLeave={start}
          onFocus={pause}
          onBlur={start}
          className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-xl bg-gray-100 px-4 py-3 text-gray-900 shadow-2xl"
        >
          <p className="flex-1 text-sm">{toast.message}</p>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              className="rounded-md px-2 py-1 text-sm font-semibold text-blue-800 hover:bg-blue-100 focus-visible:outline-blue-700"
              onClick={() => {
                toast.onAction?.()
                onDismiss()
              }}
            >
              {toast.actionLabel}
            </button>
          )}
          <button
            type="button"
            aria-label="Dismiss"
            className="rounded-md px-2 py-1 text-lg leading-none text-gray-600 hover:bg-gray-200 focus-visible:outline-blue-700"
            onClick={onDismiss}
          >
            ×
          </button>
        </div>
      )}
    </div>
  )
}
