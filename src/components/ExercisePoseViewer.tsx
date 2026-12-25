import { useState } from 'react'
import type { Exercise } from '../types/exercise'
import { getPrimaryCategoryForExercise } from '../utils/muscleCategories'

interface ExercisePoseViewerProps {
  exercise: Exercise
}

export function ExercisePoseViewer({ exercise }: ExercisePoseViewerProps) {
  const [activePose, setActivePose] = useState<'both' | 'start' | 'peak'>('both')
  const { images, name } = exercise

  const hasStartAndPeak = Boolean(images?.start && images?.peak)
  const singleSrc = images?.main || images?.start || images?.peak

  if (hasStartAndPeak && images?.start && images?.peak) {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-end gap-1.5">
          {(['both', 'start', 'peak'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setActivePose(mode)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium capitalize cursor-pointer ${
                activePose === mode
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {mode === 'both' ? 'Side by Side' : `${mode} Pose`}
            </button>
          ))}
        </div>

        <div
          className={`grid gap-2 ${activePose === 'both' ? 'grid-cols-2' : 'grid-cols-1'}`}
        >
          {(activePose === 'both' || activePose === 'start') && (
            <figure className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white">
              <img
                src={images.start}
                alt={`${name} start pose`}
                className="w-full aspect-square object-contain block"
              />
              <figcaption className="text-center text-[11px] font-semibold py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Start Pose
              </figcaption>
            </figure>
          )}
          {(activePose === 'both' || activePose === 'peak') && (
            <figure className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white">
              <img
                src={images.peak}
                alt={`${name} peak pose`}
                className="w-full aspect-square object-contain block"
              />
              <figcaption className="text-center text-[11px] font-semibold py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                Peak Pose
              </figcaption>
            </figure>
          )}
        </div>
      </div>
    )
  }

  if (singleSrc) {
    return (
      <figure className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white max-w-xs mx-auto">
        <img
          src={singleSrc}
          alt={`${name} illustration`}
          className="w-full aspect-square object-contain block"
        />
        <figcaption className="text-center text-[11px] font-semibold py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
          {images?.main ? 'Hold / Stretch Position' : 'Exercise Pose'}
        </figcaption>
      </figure>
    )
  }

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 flex justify-center">
      <img
        src={getPrimaryCategoryForExercise(exercise).imagePath}
        alt={`${name} targeted muscles`}
        className="w-full max-h-56 object-contain block"
      />
    </div>
  )
}
