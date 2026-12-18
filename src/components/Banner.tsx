import type { ReactNode } from 'react'

const tones = {
  info: 'border-blue-400/60 bg-blue-950/40',
  warn: 'border-amber-400/60 bg-amber-950/40',
  error: 'border-red-400/60 bg-red-950/40',
}

type Props = {
  tone: keyof typeof tones
  children: ReactNode
  actions?: ReactNode
  onDismiss?: () => void
}

export default function Banner({ tone, children, actions, onDismiss }: Props) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex flex-col gap-3 rounded-xl border p-4 text-sm sm:flex-row sm:items-start ${tones[tone]}`}
    >
      <div className="flex-1 text-gray-100">{children}</div>
      {(actions || onDismiss) && (
        <div className="flex shrink-0 gap-2">
          {actions}
          {onDismiss && (
            <button type="button" className="btn-ghost" onClick={onDismiss}>
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  )
}
