import { useEffect, useState } from 'react'
import { RefreshCw } from 'lucide-react'

export function UpdatePrompt() {
  const [updateReady, setUpdateReady] = useState(false)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return

    let refreshing = false
    const onControllerChange = () => {
      if (refreshing) return
      refreshing = true
      setUpdateReady(true)
    }

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange)

    // Periodically check for a new service worker deployment (every 15 min)
    const interval = window.setInterval(() => {
      navigator.serviceWorker.getRegistration().then((reg) => {
        reg?.update().catch(() => {})
      })
    }, 15 * 60 * 1000)

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange)
      window.clearInterval(interval)
    }
  }, [])

  if (!updateReady) return null

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-4 right-4 z-50 rounded-2xl bg-slate-900 dark:bg-emerald-600 text-white shadow-lg border border-slate-700 dark:border-emerald-500 px-4 py-3 flex items-center gap-3 max-w-sm"
    >
      <RefreshCw className="w-4 h-4 shrink-0" />
      <div className="text-xs">
        <div className="font-semibold">Update available</div>
        <div className="opacity-90">Reload to get the latest version of GymGuide.</div>
      </div>
      <button
        onClick={() => window.location.reload()}
        className="px-3 py-1.5 rounded-xl bg-white text-slate-900 dark:text-emerald-700 text-xs font-bold shrink-0 cursor-pointer"
      >
        Update Now
      </button>
    </div>
  )
}
