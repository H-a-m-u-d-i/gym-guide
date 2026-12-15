import type { Exercise, MuscleGroupId } from '../types/exercise'

export type MuscleCategoryId = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core'

export interface MuscleCategoryInfo {
  id: MuscleCategoryId
  name: string
  imagePath: string
  muscles: MuscleGroupId[]
}

export const MUSCLE_CATEGORIES: MuscleCategoryInfo[] = [
  {
    id: 'chest',
    name: 'Chest',
    imagePath: '/illustrations/muscles/chest.jpg',
    muscles: ['chest'],
  },
  {
    id: 'back',
    name: 'Back',
    imagePath: '/illustrations/muscles/back.jpg',
    muscles: ['lats', 'upper_back', 'traps', 'lower_back'],
  },
  {
    id: 'shoulders',
    name: 'Shoulders',
    imagePath: '/illustrations/muscles/shoulders.jpg',
    muscles: ['front_delts', 'side_delts', 'rear_delts'],
  },
  {
    id: 'arms',
    name: 'Arms',
    imagePath: '/illustrations/muscles/arms.jpg',
    muscles: ['biceps', 'triceps', 'forearms'],
  },
  {
    id: 'legs',
    name: 'Legs',
    imagePath: '/illustrations/muscles/legs.jpg',
    muscles: ['quads', 'hamstrings', 'glutes', 'calves'],
  },
  {
    id: 'core',
    name: 'Core',
    imagePath: '/illustrations/muscles/core.jpg',
    muscles: ['abs', 'obliques'],
  },
]

function normalizeMuscle(m: string): string {
  return m.trim().toLowerCase().replace(/[\s-]+/g, '_')
}

export function getPrimaryCategoryForExercise(exercise: Exercise): MuscleCategoryInfo {
  const normalizedPrimary = exercise.primaryMuscles.map(normalizeMuscle)
  for (const cat of MUSCLE_CATEGORIES) {
    if (normalizedPrimary.some((m) => cat.muscles.includes(m as MuscleGroupId))) {
      return cat
    }
  }
  return MUSCLE_CATEGORIES[0]
}

export function exerciseBelongsToCategory(
  exercise: Exercise,
  categoryId: MuscleCategoryId
): boolean {
  const cat = MUSCLE_CATEGORIES.find((c) => c.id === categoryId)
  if (!cat) return false
  const normalizedPrimary = exercise.primaryMuscles.map(normalizeMuscle)
  return normalizedPrimary.some((m) => cat.muscles.includes(m as MuscleGroupId))
}
