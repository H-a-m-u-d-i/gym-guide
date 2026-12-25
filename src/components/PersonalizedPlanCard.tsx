import { Sparkles } from 'lucide-react'
import type { UserProfile } from '../types/planner'

interface PersonalizedPlanCardProps {
  profile: UserProfile
  onBuildPlan: () => void
}

export function PersonalizedPlanCard({ profile, onBuildPlan }: PersonalizedPlanCardProps) {
  return (
    <section className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 dark:from-emerald-900/50 dark:to-slate-900 border border-slate-700/60 dark:border-emerald-500/30 text-white p-5 space-y-4 shadow-sm">
      <div className="space-y-1">
        <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-semibold">
          <Sparkles className="w-3 h-3" />
          Offline Plan Builder
        </div>
        <h2 className="text-lg font-bold tracking-tight">Your training, your way.</h2>
        <p className="text-xs text-slate-300 max-w-lg">
          Build a workout plan around your goals, experience, available equipment and weekly schedule.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 text-[11px] font-medium">
        <span className="px-2.5 py-1 rounded-lg bg-white/10">{profile.experience}</span>
        <span className="px-2.5 py-1 rounded-lg bg-white/10">{profile.goal}</span>
        <span className="px-2.5 py-1 rounded-lg bg-white/10">{profile.daysPerWeek} days/wk</span>
        <span className="px-2.5 py-1 rounded-lg bg-white/10">{profile.durationMinutes} min</span>
        <span className="px-2.5 py-1 rounded-lg bg-white/10">{profile.environment}</span>
      </div>

      <div>
        <button
          onClick={onBuildPlan}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Build my personalized plan
        </button>
      </div>
    </section>
  )
}
