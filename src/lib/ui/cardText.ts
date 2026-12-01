import type { Card, Exercise, Target } from '../model/types.ts';
import { formatKg, repsLabel } from './format.ts';

type Lookup = (id: string) => Exercise | undefined;

export function cardTitle(card: Card, lookup: Lookup): string {
	if (card.target) return lookup(card.target.exerciseId)?.name ?? 'Unknown exercise';
	return card.openSlot?.label || 'Open slot';
}

function weightText(target: Target): string {
	const weights = target.sets.map((s) => s.weightG ?? 0).filter((w) => w > 0);
	if (!weights.length) return '';
	const lo = Math.min(...weights);
	const hi = Math.max(...weights);
	return lo === hi ? `${formatKg(lo)} kg` : `${formatKg(lo)}-${formatKg(hi)} kg`;
}

export function targetSummary(target: Target, exercise: Exercise | undefined): string {
	const mode = exercise?.mode ?? 'weight_reps';
	const sets = target.sets.length;
	const weight = weightText(target);
	if (mode === 'duration') return `${target.minutes ?? 0} min`;
	if (mode === 'timed_hold')
		return [`${sets} hold${sets === 1 ? '' : 's'}`, weight].filter(Boolean).join(' · ');
	if (mode === 'bodyweight_max')
		return [`${sets} × max`, weight && `+${weight}`].filter(Boolean).join(' · ');
	return [`${sets} × ${repsLabel(target.repMin, target.repMax)}`, weight]
		.filter(Boolean)
		.join(' · ');
}

export function cardChips(card: Card): string[] {
	const chips: string[] = [];
	if (card.target?.sideMode === 'each_leg') chips.push('Each leg');
	if (card.target?.sideMode === 'each_arm') chips.push('Each arm');
	if (card.straps === 'with') chips.push('Straps');
	if (card.straps === 'without') chips.push('No straps');
	if (card.belt) chips.push('Belt');
	if (card.band) chips.push('Band');
	return chips;
}
