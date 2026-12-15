import { useState } from 'react'
import { X, AlertTriangle, CheckCircle2, RefreshCw, Info, ExternalLink, WifiOff } from 'lucide-react'
import type { EquipmentEnvironment, Exercise } from '../types/exercise'
import { findSubstitutions } from '../utils/substitutions'
import { getPrimaryCategoryForExercise } from '../utils/muscleCategories'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

interface ExerciseDetailModalProps {
  exercise: Exercise
  allExercises: Exercise[]
  initialEnvironment: EquipmentEnvironment
  onClose: () => void
  onSelectExercise: (exercise: Exercise) => void
}

const ENV_LABELS: { id: EquipmentEnvironment; label: string }[] = [
  { id: 'FullGym', label: 'Full Gym' },
  { id: 'PairOfDumbbells', label: 'Pair of DBs' },
  { id: 'SingleDumbbell', label: '1 Dumbbell' },
  { id: 'Bodyweight', label: 'Bodyweight' },
]

export function ExerciseDetailModal({
  exercise,
  allExercises,
  initialEnvironment,
  onClose,
  onSelectExercise,
}: ExerciseDetailModalProps) {
  const [subEnv, setSubEnv] = useState<EquipmentEnvironment>(initialEnvironment)
  const isOnline = useOnlineStatus()
  const substitutions = findSubstitutions(exercise, allExercises, subEnv, 4)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-2xl max-h-[90vh] rounded-t-2xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-medium">
                {exercise.movementPattern}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium">
                {exercise.difficulty}
              </span>
              {exercise.singleDumbbellCompatible && (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 dark:text-sky-400 text-xs font-medium">
                  1-DB Ready
                </span>
              )}
            </div>
            <h2 id="exercise-modal-title" className="text-xl font-bold">
              {exercise.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close exercise details"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-sm">
          <p className="text-slate-600 dark:text-slate-300">{exercise.shortDescription}</p>

          {/* Anatomical Muscle Visual (Offline-Ready) */}
          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex justify-center">
            <img
              src={getPrimaryCategoryForExercise(exercise).imagePath}
              alt={`${exercise.name} targeted muscles`}
              className="w-full max-h-56 object-contain block"
            />
          </div>

          {/* Muscles & Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Primary Muscles</div>
              <div className="font-semibold capitalize mt-0.5">
                {exercise.primaryMuscles.join(', ').replace(/_/g, ' ')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Rep Range &amp; Tempo</div>
              <div className="font-semibold mt-0.5">
                {exercise.suggestedRepRange} ({exercise.tempo})
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 col-span-2 sm:col-span-1">
              <div className="text-xs text-slate-500 dark:text-slate-400">Equipment</div>
              <div className="font-semibold mt-0.5">
                {exercise.requiredEquipment.join(', ')}
                {exercise.equipmentQuantity.min > 0 && (
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    {' '}
                    (min {exercise.equipmentQuantity.min}, rec {exercise.equipmentQuantity.recommended})
                  </span>
                )}
              </div>
              {exercise.optionalEquipment && exercise.optionalEquipment.length > 0 && (
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  Optional: {exercise.optionalEquipment.join(', ')}
                </div>
              )}
            </div>
          </div>

          {/* Warm-up & Progression */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Warm-up Requirement</div>
              <div className="font-medium mt-0.5 capitalize">
                {exercise.warmupRequirements.replace(/_/g, ' ')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
              <div className="text-xs text-slate-500 dark:text-slate-400">Progression Method</div>
              <div className="font-medium mt-0.5 capitalize">
                {exercise.progressionOptions.overloadMethod.replace(/_/g, ' ')}
              </div>
            </div>
          </div>

          {/* Single Dumbbell Guidance */}
          {exercise.singleDumbbellCompatible && exercise.singleDumbbellGuidance && (
            <div className="p-3.5 rounded-xl bg-sky-500/10 border border-sky-500/20 flex gap-3">
              <Info className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-sky-800 dark:text-sky-300 text-xs uppercase tracking-wide">
                  Single-Dumbbell Guidance
                </div>
                <p className="text-slate-700 dark:text-slate-300 mt-1">
                  {exercise.singleDumbbellGuidance}
                </p>
              </div>
            </div>
          )}

          {/* Setup & Execution */}
          <div className="space-y-3">
            <h3 className="font-semibold text-base">Setup &amp; Execution</h3>
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-slate-100">Starting Position: </span>
              {exercise.startingPosition}
            </p>
            <ol className="list-decimal list-inside space-y-1.5 text-slate-600 dark:text-slate-300">
              {[...exercise.setupSteps, ...exercise.executionSteps].map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-slate-100">Ending Position: </span>
              {exercise.endingPosition}
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-slate-100">Breathing: </span>
              {exercise.breathingCue}
            </p>
            <p className="text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-slate-100">Range of Motion: </span>
              {exercise.romNotes}
            </p>
          </div>

          {/* Common Mistakes & Safety */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300 mb-2">
                <AlertTriangle className="w-4 h-4" />
                Common Mistakes
              </div>
              <ul className="list-disc list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {exercise.commonMistakes.map((m, i) => (
                  <li key={i}>{m}</li>
                ))}
              </ul>
            </div>
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300 mb-2">
                <CheckCircle2 className="w-4 h-4" />
                Safety Notes
              </div>
              <ul className="list-disc list-inside space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {exercise.safetyNotes.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Optional YouTube Demonstration */}
          {exercise.youtubeDemo && (
            <div className="space-y-2">
              <h3 className="font-semibold text-base">Video Demonstration</h3>
              {isOnline ? (
                <div className="space-y-2">
                  <div className="aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${exercise.youtubeDemo.videoId}?autoplay=0&rel=0`}
                      title={exercise.youtubeDemo.title}
                      className="w-full h-full"
                      allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  </div>
                  <a
                    href={exercise.youtubeDemo.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Watch on YouTube ({exercise.youtubeDemo.channel})
                  </a>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
                  <WifiOff className="w-4 h-4 shrink-0" />
                  <span>Video unavailable offline. Use the written instructions and illustration above.</span>
                </div>
              )}
            </div>
          )}

          {/* Intelligent Substitutions */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-semibold text-base">
                <RefreshCw className="w-4 h-4 text-emerald-500" />
                Alternative Exercises
              </div>
              <div className="flex flex-wrap gap-1">
                {ENV_LABELS.map(({ id, label }) => (
                  <button
                    key={id}
                    onClick={() => setSubEnv(id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      subEnv === id
                        ? 'bg-emerald-500 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {substitutions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No compatible alternatives found for this equipment environment.
              </p>
            ) : (
              <div className="space-y-2">
                {substitutions.map(({ exercise: alt, matchQuality, whySuitable, whereItDiffers }) => (
                  <button
                    key={alt.id}
                    onClick={() => onSelectExercise(alt)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{alt.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${
                            matchQuality === 'Close Substitute'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                              : 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {matchQuality}
                        </span>
                      </div>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {alt.requiredEquipment.join(', ')}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                      {whySuitable}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {whereItDiffers}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
