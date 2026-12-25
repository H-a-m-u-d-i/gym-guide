export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced'

export type MovementPattern =
  | 'Horizontal Push'
  | 'Vertical Push'
  | 'Horizontal Pull'
  | 'Vertical Pull'
  | 'Squat'
  | 'Hip Hinge'
  | 'Lunge'
  | 'Isolation'
  | 'Core'

export type EquipmentEnvironment =
  | 'Bodyweight'
  | 'SingleDumbbell'
  | 'PairOfDumbbells'
  | 'FullGym'

export type EquipmentType =
  | 'None'
  | 'Dumbbell'
  | 'Barbell'
  | 'Bench'
  | 'Cable'
  | 'Machine'
  | 'PullUpBar'
  | 'SquatRack'
  | 'SmithMachine'
  | 'ResistanceBand'

export type MuscleGroupId =
  | 'chest'
  | 'front_delts'
  | 'side_delts'
  | 'rear_delts'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'upper_back'
  | 'lats'
  | 'traps'
  | 'lower_back'
  | 'abs'
  | 'obliques'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'

export type ExecutionType = 'bilateral' | 'unilateral' | 'alternating'
export type StabilityLevel = 'high' | 'moderate' | 'low'
export type WarmupRequirement = 'pyramid_recommended' | 'light_1_set' | 'none'

export interface Exercise {
  id: string
  name: string
  alternativeNames?: string[]
  isCustom?: boolean
  catalogVersion?: number
  category: 'Compound' | 'Isolation' | 'Core'
  shortDescription: string
  difficulty: DifficultyLevel
  movementPattern: MovementPattern
  stability: StabilityLevel

  // Muscle information
  primaryMuscles: MuscleGroupId[]
  secondaryMuscles: MuscleGroupId[]

  // Equipment information
  requiredEquipment: EquipmentType[]
  optionalEquipment?: EquipmentType[]
  equipmentQuantity: { min: number; recommended: number }
  executionType: ExecutionType
  singleDumbbellCompatible: boolean
  singleDumbbellGuidance?: string

  // 15-point execution & technique
  startingPosition: string
  setupSteps: string[]
  executionSteps: string[]
  endingPosition: string
  breathingCue: string
  tempo: string
  romNotes: string
  commonMistakes: string[]
  safetyNotes: string[]
  suggestedRepRange: string
  warmupRequirements: WarmupRequirement
  progressionOptions: {
    easierVariationId?: string
    harderVariationId?: string
    overloadMethod: 'double_progression' | 'reps_only' | 'time'
  }
  illustrationPath?: string
  images?: {
    start?: string
    peak?: string
    main?: string
  }
  source?: 'builtin' | 'repdb'
  repdbCategory?: string
  formTips?: string[]
  youtubeDemo?: {
    videoId: string
    url: string
    title: string
    channel: string
  }
}

export interface RestTimerState {
  status: 'idle' | 'running' | 'paused'
  defaultSeconds: number
  remainingSeconds: number
  endTimestamp?: number
}

export interface SessionSetRecord {
  setNumber: number
  reps: number
  weight: number
  isWarmup: boolean
  isCompleted: boolean
}

export interface SessionExerciseSnapshot {
  exerciseId: string
  exerciseName?: string
  requiredEquipment?: EquipmentType[]
  primaryMuscles?: MuscleGroupId[]
  secondaryMuscles?: MuscleGroupId[]
  targetSets?: number
  targetReps?: string
  restSeconds?: number
  sets: SessionSetRecord[]
}

export interface ActiveSessionRecord {
  id: string
  sessionType?: 'workout'
  schemaVersion?: number
  planId?: string
  planName?: string
  planDayId?: string
  name: string
  startedAt: string
  status: 'in_progress' | 'paused' | 'completed'
  weightUnit?: 'kg'
  currentExerciseIndex?: number
  restTimer?: RestTimerState
  exercises: SessionExerciseSnapshot[]
  restTimerEndTimestamp?: number
  updatedAt: string
}

export interface CompletedSessionRecord {
  id: string
  planId?: string
  planName?: string
  dayName: string
  startedAt: string
  completedAt: string
  durationSeconds: number
  weightUnit?: 'kg'
  exercises: {
    exerciseId: string
    exerciseName: string
    requiredEquipment: EquipmentType[]
    primaryMuscles?: MuscleGroupId[]
    secondaryMuscles?: MuscleGroupId[]
    targetSets: number
    targetReps: string
    restSeconds: number
    sets: SessionSetRecord[]
  }[]
}

export interface SyncQueueItem {
  id: string
  operationId: string
  entityType: 'plan' | 'session' | 'profile' | 'metric'
  entityId: string
  operation: 'upsert' | 'delete'
  payload: unknown
  retryCount: number
  status: 'pending' | 'failed' | 'acknowledged'
  createdAt: string
}
