import type { EquipmentEnvironment, EquipmentType } from './exercise'

export type ExperienceLevel = 'Beginner' | 'Intermediate' | 'Advanced'
export type TrainingGoal = 'Muscle Growth' | 'Strength' | 'General Fitness'
export type EquipmentSelection = EquipmentEnvironment | 'Custom'
export type SplitType = 'Full Body' | 'Upper / Lower' | 'Push / Pull / Legs' | 'Custom'

export interface UserProfile {
  id: 'default'
  experience: ExperienceLevel
  goal: TrainingGoal
  daysPerWeek: number
  durationMinutes: number
  environment: EquipmentSelection
  customEquipment: EquipmentType[]
  customDumbbellCount?: 1 | 2
  updatedAt: string
}

export interface PlannedExercise {
  id: string
  exerciseId: string
  targetSets: number
  targetReps: string
  restSeconds: number
}

export interface WorkoutDay {
  id: string
  name: string
  exercises: PlannedExercise[]
}

export interface WorkoutPlan {
  id: string
  name: string
  splitType: SplitType
  days: WorkoutDay[]
  isActive: boolean
  revision: number
  baseRevision: number
  updatedAt: string
}
