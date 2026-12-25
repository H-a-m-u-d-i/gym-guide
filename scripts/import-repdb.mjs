import fs from 'node:fs'
import path from 'node:path'

const REPDB_DIR =
  process.env.REPDB_PATH || 'E:/My-projects/repdb-dataset/exercise-dataset-main'
const OUTPUT_JSON = path.resolve('src/data/repdbExercises.json')
const OUTPUT_IMAGES_DIR = path.resolve('public/illustrations/repdb')

const MUSCLE_MAP = {
  pectoralis_major: 'chest',
  anterior_deltoid: 'front_delts',
  lateral_deltoid: 'side_delts',
  posterior_deltoid: 'rear_delts',
  biceps_brachii: 'biceps',
  brachialis: 'biceps',
  triceps_brachii: 'triceps',
  forearm_flexors: 'forearms',
  forearm_extensors: 'forearms',
  brachioradialis: 'forearms',
  latissimus_dorsi: 'lats',
  rhomboids: 'upper_back',
  infraspinatus_teres_minor: 'upper_back',
  trapezius: 'traps',
  erector_spinae: 'lower_back',
  quadratus_lumborum: 'lower_back',
  rectus_abdominis: 'abs',
  transverse_abdominis: 'abs',
  obliques: 'obliques',
  gluteus_maximus: 'glutes',
  gluteus_medius: 'glutes',
  quadriceps: 'quads',
  hip_flexors: 'quads',
  adductors: 'quads',
  abductors: 'glutes',
  hamstrings: 'hamstrings',
  gastrocnemius: 'calves',
  soleus: 'calves',
  tibialis_anterior: 'calves',
}

function mapEquipment(rawEquip, isBodyweight) {
  if (isBodyweight || !rawEquip) return ['None']
  const list = Array.isArray(rawEquip) ? rawEquip : [rawEquip]
  const out = new Set()
  for (const eq of list) {
    const s = String(eq).toLowerCase()
    if (s.includes('dumbbell') || s.includes('kettlebell')) out.add('Dumbbell')
    else if (s.includes('barbell') || s.includes('ez_bar') || s.includes('trap_bar') || s.includes('plates')) out.add('Barbell')
    else if (s.includes('bench')) out.add('Bench')
    else if (s.includes('cable')) out.add('Cable')
    else if (s.includes('smith')) out.add('SmithMachine')
    else if (s.includes('pull_up') || s.includes('pullup') || s.includes('rings')) out.add('PullUpBar')
    else if (s.includes('band')) out.add('ResistanceBand')
    else if (s.includes('machine') || s.includes('leg_press') || s.includes('leg_curl') || s.includes('leg_extension') || s.includes('pec_deck') || s.includes('hack_squat')) out.add('Machine')
    else out.add('Machine')
  }
  return out.size > 0 ? [...out] : ['None']
}

function mapMovementPattern(e, primaryMuscles) {
  if (primaryMuscles.every((m) => m === 'abs' || m === 'obliques')) return 'Core'
  if (e.mechanic === 'isolation') return 'Isolation'
  if (e.force_type === 'push') {
    if (primaryMuscles.includes('chest')) return 'Horizontal Push'
    if (primaryMuscles.includes('front_delts') || primaryMuscles.includes('side_delts')) return 'Vertical Push'
    if (primaryMuscles.includes('quads')) return 'Squat'
  }
  if (e.force_type === 'pull') {
    if (primaryMuscles.includes('lats')) return 'Vertical Pull'
    if (primaryMuscles.includes('upper_back')) return 'Horizontal Pull'
    if (primaryMuscles.includes('hamstrings') || primaryMuscles.includes('glutes')) return 'Hip Hinge'
  }
  if (primaryMuscles.includes('quads')) return 'Squat'
  if (primaryMuscles.includes('hamstrings') || primaryMuscles.includes('glutes')) return 'Hip Hinge'
  return 'Isolation'
}

function normalizeName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
}

function main() {
  const raw = JSON.parse(fs.readFileSync(path.join(REPDB_DIR, 'exercises.json'), 'utf8'))
  const exercises = raw.exercises || []
  fs.mkdirSync(OUTPUT_IMAGES_DIR, { recursive: true })

  const mapped = []
  const copiedImages = new Set()
  let totalBytes = 0
  const unmappedMuscles = new Set()

  for (const e of exercises) {
    const primary = [
      ...new Set(
        (e.primary_muscles || []).map((m) => {
          if (!MUSCLE_MAP[m]) unmappedMuscles.add(m)
          return MUSCLE_MAP[m] || m
        })
      ),
    ]
    const secondary = [
      ...new Set(
        (e.secondary_muscles || [])
          .map((m) => MUSCLE_MAP[m] || m)
          .filter((m) => !primary.includes(m))
      ),
    ]

    const flat = e.images?.flat || {}
    const images = {}
    for (const pose of ['start', 'peak', 'main']) {
      const rel = flat[pose]
      if (!rel || rel.includes('premium-samples')) continue
      const src = path.join(REPDB_DIR, rel)
      if (!fs.existsSync(src)) continue
      const fileName = path.basename(rel)
      const dest = path.join(OUTPUT_IMAGES_DIR, fileName)
      if (!copiedImages.has(fileName)) {
        fs.copyFileSync(src, dest)
        copiedImages.add(fileName)
        totalBytes += fs.statSync(dest).size
      }
      images[pose] = `/illustrations/repdb/${fileName}`
    }

    const reqEquip = mapEquipment(e.equipment, Boolean(e.is_bodyweight))
    const isBodyweight = reqEquip.length === 1 && reqEquip[0] === 'None'
    const isSingleDb =
      reqEquip.includes('Dumbbell') &&
      (Boolean(e.is_unilateral) || reqEquip.length === 1)
    const difficulty =
      e.difficulty === 'advanced'
        ? 'Advanced'
        : e.difficulty === 'intermediate'
          ? 'Intermediate'
          : 'Beginner'
    const category =
      primary.every((m) => m === 'abs' || m === 'obliques')
        ? 'Core'
        : e.mechanic === 'compound'
          ? 'Compound'
          : 'Isolation'
    const instructions = Array.isArray(e.instructions_en)
      ? e.instructions_en
      : e.instructions_en
        ? [e.instructions_en]
        : []
    const tips = Array.isArray(e.tips_en) ? e.tips_en : e.tips_en ? [e.tips_en] : []

    mapped.push({
      id: `repdb-${e.id}`,
      name: e.name_en,
      normalizedName: normalizeName(e.name_en),
      source: 'repdb',
      repdbCategory: e.category || 'strength',
      catalogVersion: 4,
      isCustom: false,
      category,
      shortDescription: e.description_en || `${e.name_en} exercise.`,
      difficulty,
      movementPattern: mapMovementPattern(e, primary),
      stability: reqEquip.includes('Machine') || reqEquip.includes('Cable') ? 'high' : 'moderate',
      primaryMuscles: primary,
      secondaryMuscles: secondary,
      requiredEquipment: reqEquip,
      equipmentQuantity: {
        min: isBodyweight ? 0 : isSingleDb ? 1 : reqEquip.includes('Dumbbell') ? 2 : 1,
        recommended: isBodyweight ? 0 : reqEquip.includes('Dumbbell') ? 2 : 1,
      },
      executionType: e.is_unilateral ? 'unilateral' : 'bilateral',
      singleDumbbellCompatible: isSingleDb,
      startingPosition: instructions[0] || `Begin in the starting position for ${e.name_en}.`,
      setupSteps: instructions.slice(0, 1),
      executionSteps: instructions.length > 0 ? instructions : [`Perform ${e.name_en} with controlled form.`],
      endingPosition: instructions[instructions.length - 1] || 'Return smoothly to the starting position.',
      breathingCue: 'Exhale on effort; inhale as you return to the starting position.',
      tempo: e.category === 'stretching' ? 'Hold' : '2-0-1-0',
      romNotes: 'Move through a comfortable, controlled, pain-free range of motion.',
      commonMistakes: tips.length > 0 ? tips.slice(0, 2) : ['Using momentum instead of controlled form.'],
      safetyNotes: tips.length > 0 ? tips : ['Stop immediately if you feel sharp joint pain.'],
      formTips: tips,
      suggestedRepRange: e.category === 'stretching' ? '30–60 sec hold' : '8–15 reps',
      warmupRequirements: category === 'Compound' ? 'light_1_set' : 'none',
      progressionOptions: {
        overloadMethod: isBodyweight ? 'reps_only' : 'double_progression',
      },
      images,
      illustrationPath: images.start || images.main || images.peak,
    })
  }

  fs.writeFileSync(OUTPUT_JSON, JSON.stringify(mapped))
  console.log(`Imported ${mapped.length} RepDB exercises.`)
  console.log(`Copied ${copiedImages.size} WebP images (${(totalBytes / 1024 / 1024).toFixed(2)} MB).`)
  console.log(`JSON size: ${(fs.statSync(OUTPUT_JSON).size / 1024 / 1024).toFixed(2)} MB.`)
  if (unmappedMuscles.size > 0) {
    console.warn('Unmapped muscles:', [...unmappedMuscles])
  }
}

main()
