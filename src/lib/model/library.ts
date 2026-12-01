import type { Equipment, Exercise, Load, Mode, Muscle, SideMode } from './types.ts';
import { DEFAULT_STEP_G } from './types.ts';

interface Extra {
	mode?: Mode;
	side?: SideMode;
	load?: Load;
	stepG?: number;
}

function ex(
	id: string,
	name: string,
	muscle: Muscle,
	equipment: Equipment,
	extra: Extra = {}
): Exercise {
	return {
		id,
		name,
		muscle,
		equipment,
		mode: extra.mode ?? (equipment === 'bodyweight' ? 'bodyweight_max' : 'weight_reps'),
		sideMode: extra.side ?? 'both',
		load: extra.load ?? 'total',
		stepG: extra.stepG ?? DEFAULT_STEP_G[equipment],
		custom: false
	};
}

const pair: Extra = { load: 'two_dumbbells' };
const leg: Extra = { side: 'each_leg' };
const arm: Extra = { side: 'each_arm' };
const hold: Extra = { mode: 'timed_hold' };
const cardio: Extra = { mode: 'duration' };

export const LIBRARY: Exercise[] = [
	ex('hip-thrust-barbell', 'Barbell Hip Thrust', 'glutes', 'barbell'),
	ex('glute-bridge-dumbbell', 'Dumbbell Glute Bridge', 'glutes', 'dumbbell'),
	ex('kettlebell-swing', 'Kettlebell Swing', 'glutes', 'kettlebell'),
	ex('hip-abduction-machine', 'Hip Abduction Machine', 'glutes', 'machine'),
	ex('glute-kickback-cable', 'Cable Glute Kickback', 'glutes', 'cable', leg),
	ex('hip-thrust-machine', 'Hip Thrust Machine', 'glutes', 'machine'),
	ex('glute-bridge', 'Glute Bridge', 'glutes', 'bodyweight'),
	ex('single-leg-glute-bridge', 'Single-Leg Glute Bridge', 'glutes', 'bodyweight', leg),
	ex('frog-pump', 'Frog Pump', 'glutes', 'bodyweight'),

	ex('romanian-deadlift-barbell', 'Barbell Romanian Deadlift', 'hamstrings', 'barbell'),
	ex('romanian-deadlift-dumbbell', 'Dumbbell Romanian Deadlift', 'hamstrings', 'dumbbell', pair),
	ex('single-leg-rdl-dumbbell', 'Single-Leg Dumbbell RDL', 'hamstrings', 'dumbbell', leg),
	ex('good-morning', 'Good Morning', 'hamstrings', 'barbell'),
	ex('lying-leg-curl', 'Lying Leg Curl', 'hamstrings', 'machine'),
	ex('seated-leg-curl', 'Seated Leg Curl', 'hamstrings', 'machine'),
	ex('cable-pull-through', 'Cable Pull-Through', 'hamstrings', 'cable'),
	ex('nordic-curl', 'Nordic Curl', 'hamstrings', 'bodyweight'),
	ex('back-extension', 'Back Extension', 'hamstrings', 'bodyweight'),

	ex('back-squat', 'Back Squat', 'quads', 'barbell'),
	ex('front-squat', 'Front Squat', 'quads', 'barbell'),
	ex('goblet-squat', 'Goblet Squat', 'quads', 'dumbbell'),
	ex('bulgarian-split-squat', 'Bulgarian Split Squat', 'quads', 'dumbbell', { ...leg, ...pair }),
	ex('walking-lunge', 'Dumbbell Walking Lunge', 'quads', 'dumbbell', { ...leg, ...pair }),
	ex('step-up', 'Dumbbell Step-Up', 'quads', 'dumbbell', { ...leg, ...pair }),
	ex('kettlebell-goblet-squat', 'Kettlebell Goblet Squat', 'quads', 'kettlebell'),
	ex('leg-press', 'Leg Press', 'quads', 'machine', { stepG: 5000 }),
	ex('leg-extension', 'Leg Extension', 'quads', 'machine'),
	ex('single-leg-extension', 'Single-Leg Extension', 'quads', 'machine', leg),
	ex('hack-squat', 'Hack Squat', 'quads', 'machine', { stepG: 5000 }),
	ex('air-squat', 'Air Squat', 'quads', 'bodyweight'),
	ex('wall-sit', 'Wall Sit', 'quads', 'bodyweight', hold),

	ex('deadlift', 'Deadlift', 'back', 'barbell'),
	ex('barbell-row', 'Barbell Row', 'back', 'barbell'),
	ex('one-arm-dumbbell-row', 'One-Arm Dumbbell Row', 'back', 'dumbbell', arm),
	ex('chest-supported-row', 'Chest-Supported Dumbbell Row', 'back', 'dumbbell', pair),
	ex('kettlebell-row', 'Kettlebell Row', 'back', 'kettlebell', arm),
	ex('lat-pulldown', 'Lat Pulldown', 'back', 'cable', { stepG: 2500 }),
	ex('seated-cable-row', 'Seated Cable Row', 'back', 'cable', { stepG: 2500 }),
	ex('straight-arm-pulldown', 'Straight-Arm Pulldown', 'back', 'cable'),
	ex('machine-row', 'Machine Row', 'back', 'machine'),
	ex('assisted-pull-up', 'Assisted Pull-Up', 'back', 'machine'),
	ex('pull-up', 'Pull-Up', 'back', 'bodyweight'),
	ex('chin-up', 'Chin-Up', 'back', 'bodyweight'),
	ex('inverted-row', 'Inverted Row', 'back', 'bodyweight'),

	ex('bench-press', 'Bench Press', 'chest', 'barbell'),
	ex('incline-bench-press', 'Incline Bench Press', 'chest', 'barbell'),
	ex('dumbbell-bench-press', 'Dumbbell Bench Press', 'chest', 'dumbbell', pair),
	ex('incline-dumbbell-press', 'Incline Dumbbell Press', 'chest', 'dumbbell', pair),
	ex('dumbbell-fly', 'Dumbbell Fly', 'chest', 'dumbbell', pair),
	ex('chest-press-machine', 'Chest Press Machine', 'chest', 'machine'),
	ex('pec-deck', 'Pec Deck', 'chest', 'machine'),
	ex('cable-crossover', 'Cable Crossover', 'chest', 'cable'),
	ex('push-up', 'Push-Up', 'chest', 'bodyweight'),
	ex('dip', 'Dip', 'chest', 'bodyweight'),

	ex('overhead-press', 'Overhead Press', 'shoulders', 'barbell'),
	ex('dumbbell-shoulder-press', 'Dumbbell Shoulder Press', 'shoulders', 'dumbbell', pair),
	ex('lateral-raise', 'Lateral Raise', 'shoulders', 'dumbbell', pair),
	ex('rear-delt-fly', 'Rear Delt Fly', 'shoulders', 'dumbbell', pair),
	ex('kettlebell-press', 'Kettlebell Press', 'shoulders', 'kettlebell', arm),
	ex('shoulder-press-machine', 'Shoulder Press Machine', 'shoulders', 'machine'),
	ex('cable-lateral-raise', 'Cable Lateral Raise', 'shoulders', 'cable', arm),
	ex('face-pull', 'Face Pull', 'shoulders', 'cable'),
	ex('pike-push-up', 'Pike Push-Up', 'shoulders', 'bodyweight'),

	ex('barbell-curl', 'Barbell Curl', 'arms', 'barbell'),
	ex('dumbbell-curl', 'Dumbbell Curl', 'arms', 'dumbbell', pair),
	ex('hammer-curl', 'Hammer Curl', 'arms', 'dumbbell', pair),
	ex('overhead-triceps-extension', 'Overhead Triceps Extension', 'arms', 'dumbbell'),
	ex('skull-crusher', 'Skull Crusher', 'arms', 'barbell'),
	ex('cable-curl', 'Cable Curl', 'arms', 'cable'),
	ex('triceps-pushdown', 'Triceps Pushdown', 'arms', 'cable'),
	ex('preacher-curl-machine', 'Preacher Curl Machine', 'arms', 'machine'),
	ex('bench-dip', 'Bench Dip', 'arms', 'bodyweight'),

	ex('plank', 'Plank', 'core', 'bodyweight', hold),
	ex('side-plank', 'Side Plank', 'core', 'bodyweight', { ...hold, side: 'each_arm' }),
	ex('hanging-knee-raise', 'Hanging Knee Raise', 'core', 'bodyweight'),
	ex('dead-bug', 'Dead Bug', 'core', 'bodyweight'),
	ex('cable-crunch', 'Cable Crunch', 'core', 'cable'),
	ex('pallof-press', 'Pallof Press', 'core', 'cable', arm),
	ex('ab-crunch-machine', 'Ab Crunch Machine', 'core', 'machine'),
	ex('russian-twist', 'Russian Twist', 'core', 'dumbbell'),
	ex('suitcase-carry', 'Suitcase Carry', 'core', 'kettlebell', { ...hold, side: 'each_arm' }),

	ex('farmers-walk', "Farmer's Walk", 'grip', 'dumbbell', { ...hold, ...pair }),
	ex('dead-hang', 'Dead Hang', 'grip', 'bodyweight', hold),
	ex('plate-pinch', 'Plate Pinch', 'grip', 'barbell', { ...hold, stepG: 2500 }),
	ex('wrist-curl', 'Wrist Curl', 'grip', 'dumbbell', pair),
	ex('cable-wrist-curl', 'Cable Wrist Curl', 'grip', 'cable'),
	ex('kettlebell-bottoms-up-hold', 'Kettlebell Bottoms-Up Hold', 'grip', 'kettlebell', {
		...hold,
		side: 'each_arm'
	}),

	ex('treadmill', 'Treadmill', 'cardio', 'machine', cardio),
	ex('stationary-bike', 'Stationary Bike', 'cardio', 'machine', cardio),
	ex('rowing-machine', 'Rowing Machine', 'cardio', 'machine', cardio),
	ex('stair-climber', 'Stair Climber', 'cardio', 'machine', cardio),
	ex('elliptical', 'Elliptical', 'cardio', 'machine', cardio),
	ex('jump-rope', 'Jump Rope', 'cardio', 'bodyweight', cardio),
	ex('brisk-walk', 'Brisk Walk', 'cardio', 'bodyweight', cardio),
	ex('kettlebell-circuit', 'Kettlebell Circuit', 'cardio', 'kettlebell', cardio)
];

export const LIBRARY_IDS = new Set(LIBRARY.map((e) => e.id));
