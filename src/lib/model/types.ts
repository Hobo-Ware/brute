export type Muscle =
	| 'glutes'
	| 'hamstrings'
	| 'quads'
	| 'back'
	| 'chest'
	| 'shoulders'
	| 'arms'
	| 'core'
	| 'grip'
	| 'cardio';
export type Equipment = 'barbell' | 'dumbbell' | 'kettlebell' | 'machine' | 'cable' | 'bodyweight';
export type Mode = 'weight_reps' | 'bodyweight_max' | 'timed_hold' | 'duration';
export type SideMode = 'both' | 'each_leg' | 'each_arm';
export type Rating = 1 | 2 | 3 | 4 | 5;
export type Load = 'total' | 'two_dumbbells';
export type Straps = 'unset' | 'with' | 'without';
export type Side = 'left' | 'right';

export interface Exercise {
	id: string;
	name: string;
	muscle: Muscle;
	equipment: Equipment;
	mode: Mode;
	sideMode: SideMode;
	load: Load;
	stepG: number;
	custom: boolean;
}

export interface PlannedSet {
	weightG: number | null;
}

export interface Target {
	exerciseId: string;
	sets: PlannedSet[];
	repMin: number | null;
	repMax: number | null;
	minutes: number | null;
	sideMode: SideMode;
	load: Load;
	weightEditedAt: string | null;
}

export interface OpenSlot {
	muscle: Muscle;
	label: string;
}

export interface Card {
	id: string;
	target: Target | null;
	openSlot: OpenSlot | null;
	alternative: Target | null;
	restBetweenSec: number;
	restAfterSec: number;
	priority: boolean;
	optional: boolean;
	straps: Straps;
	belt: boolean;
	band: boolean;
	leadSide: Side;
	note: string;
}

export interface Block {
	id: string;
	cards: Card[];
}

export interface Routine {
	id: string;
	name: string;
	color: string;
	blocks: Block[];
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface Schedule {
	usual: Partial<Record<Weekday, string>>;
	overrides: Record<string, Partial<Record<number, string | null>>>;
}

export interface SetLog {
	weightG: number | null;
	goalReps: number | null;
	reps: number | null;
	repsLeft: number | null;
	repsRight: number | null;
	seconds: number | null;
	minutes: number | null;
	doneAt: string | null;
	leftDoneAt: string | null;
	rightDoneAt: string | null;
}

export interface CardLog {
	card: Card;
	exerciseId: string | null;
	sets: SetLog[];
	rating: Rating | null;
	completedAt: string | null;
}

export interface SessionBlock {
	id: string;
	logs: CardLog[];
}

export interface Session {
	id: string;
	routineId: string;
	routineName: string;
	color: string;
	date: string;
	startedAt: string;
	finishedAt: string | null;
	blocks: SessionBlock[];
	restEndsAt: string | null;
}

export type PhaseKind = 'deficit' | 'gain' | 'recomp' | 'maintenance' | 'recovery';

export interface Phase {
	id: string;
	kind: PhaseKind;
	startDate: string;
	endDate: string | null;
}

export type PhaseTargets = Record<PhaseKind, number | null>;

export interface BodyDay {
	date: string;
	weightG: number | null;
	kcal: number | null;
	waistMm: number | null;
	hipsMm: number | null;
	chestMm: number | null;
	thighMm: number | null;
	armMm: number | null;
}

export interface Backup {
	app: 'brute';
	version: 2;
	exportedAt: string;
	goalBanner: string;
	exercises: Exercise[];
	routines: Routine[];
	schedule: Schedule;
	sessions: Session[];
	bodyLog: BodyDay[];
	phases: Phase[];
	phaseTargets: PhaseTargets;
}

export const MUSCLES: { id: Muscle; label: string }[] = [
	{ id: 'glutes', label: 'Glutes' },
	{ id: 'hamstrings', label: 'Hamstrings' },
	{ id: 'quads', label: 'Quads' },
	{ id: 'back', label: 'Back' },
	{ id: 'chest', label: 'Chest' },
	{ id: 'shoulders', label: 'Shoulders' },
	{ id: 'arms', label: 'Arms' },
	{ id: 'core', label: 'Core' },
	{ id: 'grip', label: 'Grip' },
	{ id: 'cardio', label: 'Cardio' }
];

export const EQUIPMENT_GROUPS = [
	{ id: 'free', label: 'Free weights', members: ['barbell', 'dumbbell', 'kettlebell'] },
	{ id: 'machine', label: 'Machine or cable', members: ['machine', 'cable'] },
	{ id: 'bodyweight', label: 'Bodyweight', members: ['bodyweight'] }
] as const satisfies { id: string; label: string; members: Equipment[] }[];

export type EquipmentGroup = (typeof EQUIPMENT_GROUPS)[number]['id'];

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
	barbell: 'Barbell',
	dumbbell: 'Dumbbell',
	kettlebell: 'Kettlebell',
	machine: 'Machine',
	cable: 'Cable',
	bodyweight: 'Bodyweight'
};

export const STEPS_G = [500, 1000, 2000, 2500, 4000, 5000] as const;

export const DEFAULT_STEP_G: Record<Equipment, number> = {
	barbell: 2500,
	dumbbell: 1000,
	machine: 2500,
	cable: 1000,
	kettlebell: 4000,
	bodyweight: 1000
};

export const RATINGS: { value: Rating; label: string; meaning: string }[] = [
	{ value: 1, label: 'PRRR', meaning: 'felt like a warm-up' },
	{ value: 2, label: 'Prr', meaning: '3 to 4 more reps were possible' },
	{ value: 3, label: 'Good', meaning: '1 to 2 reps left in the tank' },
	{ value: 4, label: 'Grr', meaning: 'barely made it with good form' },
	{ value: 5, label: 'GRRR', meaning: 'all out, or could not finish' }
];
