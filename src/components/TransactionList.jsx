import { formatCurrency, formatDate } from '@/lib/formatters'

export default function TransactionList({ transactions, onDelete }) {
  return (
    <div className="bg-gray-800 rounded-xl p-6">
      <h2 className="text-lg font-semibold text-white mb-4">
        Transactions{' '}
        {transactions.length > 0 && (
          <span className="text-gray-500 font-normal text-sm">({transactions.length})</span>
        )}
      </h2>

      {transactions.length === 0 ? (
        <p className="text-gray-500 text-sm text-center py-10">
          No transactions yet. Add one above!
        </p>
      ) : (
        <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
          {transactions.map((t) => (
            <div key={t.id} className="flex items-center gap-3 p-3 bg-gray-700 rounded-lg">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-600 text-gray-300 shrink-0">
                    {t.category}
                  </span>
                  {t.description && (
                    <span className="text-sm text-gray-300 truncate">{t.description}</span>
                  )}
                </div>
                <p className="text-xs text-gray-500 mt-1">{formatDate(t.date)}</p>
              </div>

              <span
                className={`font-semibold text-sm shrink-0 ${
                  t.type === 'income' ? 'text-green-400' : 'text-red-400'
                }`}
              >
                {t.type === 'income' ? '+' : '-'}
                {formatCurrency(t.amount)}
              </span>

              <button
                onClick={() => onDelete(t.id)}
                aria-label="Delete transaction"
                className="text-gray-500 hover:text-red-400 transition-colors text-xl leading-none shrink-0 ml-1"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
