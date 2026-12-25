import type { Exercise } from '../types/exercise'
import repdbRaw from './repdbExercises.json'

type RawRepdbExercise = Exercise & { normalizedName?: string }

export const CURATED_EXERCISES: Exercise[] = (repdbRaw as RawRepdbExercise[]).map(
  ({ normalizedName: _n, ...rest }) => rest
)
