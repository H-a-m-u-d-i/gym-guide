import type { EquipmentEnvironment, EquipmentType, Exercise } from '../types/exercise'

export interface SubstitutionMatch {
  exercise: Exercise
  score: number
  matchQuality: 'Close Substitute' | 'Partial Alternative'
  whySuitable: string
  whereItDiffers: string
}

export const ENVIRONMENT_EQUIPMENT: Record<EquipmentEnvironment, EquipmentType[]> = {
  Bodyweight: ['None'],
  SingleDumbbell: ['None', 'Dumbbell'],
  PairOfDumbbells: ['None', 'Dumbbell'],
  FullGym: [
    'None',
    'Dumbbell',
    'Barbell',
    'Bench',
    'Cable',
    'Machine',
    'PullUpBar',
    'SquatRack',
    'SmithMachine',
    'ResistanceBand',
  ],
}

export function isExerciseCompatibleWithEnvironment(
  exercise: Exercise,
  env: EquipmentEnvironment
): boolean {
  const allowed = ENVIRONMENT_EQUIPMENT[env]
  const hasAllRequired = exercise.requiredEquipment.every((eq) => allowed.includes(eq))
  if (!hasAllRequired) return false

  const isBodyweight =
    exercise.requiredEquipment.length > 0 &&
    exercise.requiredEquipment.every((eq) => eq === 'None')

  if (env === 'Bodyweight') {
    return isBodyweight && exercise.equipmentQuantity.min === 0
  }

  if (env === 'SingleDumbbell') {
    return (
      !isBodyweight &&
      exercise.requiredEquipment.includes('Dumbbell') &&
      exercise.singleDumbbellCompatible &&
      exercise.equipmentQuantity.min === 1
    )
  }

  if (env === 'PairOfDumbbells') {
    return (
      !isBodyweight &&
      exercise.requiredEquipment.includes('Dumbbell') &&
      exercise.equipmentQuantity.min === 2
    )
  }

  return true
}

export function findSubstitutions(
  target: Exercise,
  allExercises: Exercise[],
  env: EquipmentEnvironment,
  limit = 4
): SubstitutionMatch[] {
  const candidates = allExercises.filter(
    (ex) => ex.id !== target.id && isExerciseCompatibleWithEnvironment(ex, env)
  )

  const scored: SubstitutionMatch[] = []

  for (const candidate of candidates) {
    const sharedPrimary = candidate.primaryMuscles.filter((m) =>
      target.primaryMuscles.includes(m)
    )
    if (sharedPrimary.length === 0) continue

    const samePattern = candidate.movementPattern === target.movementPattern
    let score = sharedPrimary.length * 35
    if (samePattern) score += 35

    const sharedSecondary = candidate.secondaryMuscles.filter((m) =>
      target.secondaryMuscles.includes(m)
    )
    score += sharedSecondary.length * 5

    if (candidate.executionType === target.executionType) score += 10
    if (candidate.stability === target.stability) score += 5
    if (candidate.difficulty === target.difficulty) score += 5

    const matchQuality: SubstitutionMatch['matchQuality'] = samePattern
      ? 'Close Substitute'
      : 'Partial Alternative'

    const primaryList = sharedPrimary.map((m) => m.replace(/_/g, ' ')).join(', ')
    const whySuitable = samePattern
      ? `Shares the ${target.movementPattern} pattern and targets ${primaryList}.`
      : `Targets ${primaryList}, though via a ${candidate.movementPattern} pattern rather than ${target.movementPattern}.`

    const diffs: string[] = []
    if (candidate.executionType !== target.executionType) {
      diffs.push(`${candidate.executionType} execution (vs. ${target.executionType})`)
    }
    if (candidate.stability !== target.stability) {
      diffs.push(`${candidate.stability} stability (vs. ${target.stability})`)
    }
    if (candidate.difficulty !== target.difficulty) {
      diffs.push(`${candidate.difficulty} difficulty (vs. ${target.difficulty})`)
    }
    if (
      candidate.requiredEquipment.join(',') !== target.requiredEquipment.join(',') ||
      candidate.equipmentQuantity.min !== target.equipmentQuantity.min
    ) {
      const qty =
        candidate.equipmentQuantity.min > 0 ? ` (min ${candidate.equipmentQuantity.min})` : ''
      diffs.push(`requires ${candidate.requiredEquipment.join(' + ')}${qty}`)
    }
    if (candidate.romNotes !== target.romNotes) {
      diffs.push('different ROM/loading profile')
    }

    const whereItDiffers =
      diffs.length > 0
        ? `Differs: ${diffs.join('; ')}.`
        : 'Similar equipment, stability, and execution profile.'

    scored.push({
      exercise: candidate,
      score,
      matchQuality,
      whySuitable,
      whereItDiffers,
    })
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
}
