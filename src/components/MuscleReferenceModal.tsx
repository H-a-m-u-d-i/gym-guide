import { X } from 'lucide-react'

interface MuscleReferenceModalProps {
  onClose: () => void
}

export function MuscleReferenceModal({ onClose }: MuscleReferenceModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="muscle-ref-title"
    >
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-2xl max-h-[90vh] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl">
        <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 id="muscle-ref-title" className="text-lg font-bold">
              Muscle Group Reference
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Static front &amp; back anatomical reference (available offline).
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close muscle reference"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Front View */}
          <div className="rounded-xl bg-slate-950 p-4 text-center">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Front View
            </div>
            <svg viewBox="0 0 200 300" className="w-full max-w-[200px] mx-auto" fill="none">
              <circle cx="100" cy="26" r="14" stroke="#64748b" strokeWidth="2" />
              <path d="M70 48 L130 48 L122 135 L78 135 Z" stroke="#64748b" strokeWidth="2" />
              <path d="M70 48 L48 115 M130 48 L152 115" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
              <path d="M84 135 L78 265 M116 135 L122 265" stroke="#64748b" strokeWidth="8" strokeLinecap="round" />
              {/* Highlighted regions & labels */}
              <rect x="76" y="54" width="48" height="22" rx="4" fill="#10b981" fillOpacity="0.25" stroke="#10b981" strokeWidth="1.5" />
              <text x="100" y="69" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="bold">CHEST</text>

              <circle cx="62" cy="54" r="9" fill="#38bdf8" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1.5" />
              <circle cx="138" cy="54" r="9" fill="#38bdf8" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="32" y="57" textAnchor="middle" fill="#7dd3fc" fontSize="8">DELTS</text>

              <text x="42" y="92" textAnchor="middle" fill="#cbd5e1" fontSize="8">BICEPS</text>

              <rect x="84" y="82" width="32" height="44" rx="4" fill="#10b981" fillOpacity="0.2" stroke="#10b981" strokeWidth="1.5" />
              <text x="100" y="108" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="bold">ABS</text>

              <rect x="73" y="152" width="18" height="52" rx="4" fill="#38bdf8" fillOpacity="0.2" stroke="#38bdf8" strokeWidth="1.5" />
              <rect x="109" y="152" width="18" height="52" rx="4" fill="#38bdf8" fillOpacity="0.2" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="100" y="182" textAnchor="middle" fill="#7dd3fc" fontSize="9" fontWeight="bold">QUADS</text>
            </svg>
          </div>

          {/* Back View */}
          <div className="rounded-xl bg-slate-950 p-4 text-center">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Back View
            </div>
            <svg viewBox="0 0 200 300" className="w-full max-w-[200px] mx-auto" fill="none">
              <circle cx="100" cy="26" r="14" stroke="#64748b" strokeWidth="2" />
              <path d="M70 48 L130 48 L122 135 L78 135 Z" stroke="#64748b" strokeWidth="2" />
              <path d="M70 48 L48 115 M130 48 L152 115" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
              <path d="M84 135 L78 265 M116 135 L122 265" stroke="#64748b" strokeWidth="8" strokeLinecap="round" />

              <polygon points="82,46 118,46 100,66" fill="#38bdf8" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="100" y="57" textAnchor="middle" fill="#7dd3fc" fontSize="8" fontWeight="bold">TRAPS</text>

              <rect x="74" y="66" width="52" height="36" rx="4" fill="#10b981" fillOpacity="0.25" stroke="#10b981" strokeWidth="1.5" />
              <text x="100" y="88" textAnchor="middle" fill="#6ee7b7" fontSize="9" fontWeight="bold">LATS / BACK</text>

              <text x="38" y="88" textAnchor="middle" fill="#cbd5e1" fontSize="8">TRICEPS</text>

              <rect x="78" y="128" width="44" height="24" rx="6" fill="#38bdf8" fillOpacity="0.25" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="100" y="143" textAnchor="middle" fill="#7dd3fc" fontSize="9" fontWeight="bold">GLUTES</text>

              <rect x="73" y="160" width="18" height="45" rx="4" fill="#10b981" fillOpacity="0.2" stroke="#10b981" strokeWidth="1.5" />
              <rect x="109" y="160" width="18" height="45" rx="4" fill="#10b981" fillOpacity="0.2" stroke="#10b981" strokeWidth="1.5" />
              <text x="100" y="186" textAnchor="middle" fill="#6ee7b7" fontSize="8" fontWeight="bold">HAMSTRINGS</text>

              <text x="100" y="242" textAnchor="middle" fill="#cbd5e1" fontSize="8">CALVES</text>
            </svg>
          </div>
        </div>
      </div>
    </div>
  )
}
