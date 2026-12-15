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

export function getPrimaryCategoryForExercise(exercise: Exercise): MuscleCategoryInfo {
  for (const cat of MUSCLE_CATEGORIES) {
    if (exercise.primaryMuscles.some((m) => cat.muscles.includes(m))) {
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
  return (
    exercise.primaryMuscles.some((m) => cat.muscles.includes(m)) ||
    exercise.secondaryMuscles.some((m) => cat.muscles.includes(m))
  )
}
