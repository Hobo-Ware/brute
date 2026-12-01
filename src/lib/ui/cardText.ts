import type { Card, Exercise, Target } from '../model/types.ts';
import { exerciseName, t } from '../i18n/index.svelte.ts';
import { formatKg, minutesText, repsLabel } from './format.ts';

type Lookup = (id: string) => Exercise | undefined;

export function cardTitle(card: Card, lookup: Lookup): string {
	if (card.target) return exerciseName(lookup(card.target.exerciseId)) ?? t('card.unknown');
	return card.openSlot?.label || t('card.openSlot');
}

function weightText(target: Target): string {
	const weights = target.sets.map((s) => s.weightG ?? 0).filter((w) => w > 0);
	if (!weights.length) return '';
	const lo = Math.min(...weights);
	const hi = Math.max(...weights);
	const kg = t('unit.kg');
	return lo === hi ? `${formatKg(lo)} ${kg}` : `${formatKg(lo)}-${formatKg(hi)} ${kg}`;
}

export function targetSummary(target: Target, exercise: Exercise | undefined): string {
	const mode = exercise?.mode ?? 'weight_reps';
	const sets = target.sets.length;
	const weight = weightText(target);
	if (mode === 'duration') return minutesText(target.minutes ?? 0);
	if (mode === 'timed_hold')
		return [t('chip.holds', { count: sets }), weight].filter(Boolean).join(' · ');
	if (mode === 'bodyweight_max')
		return [`${sets} × ${t('chip.max')}`, weight && `+${weight}`].filter(Boolean).join(' · ');
	return [`${sets} × ${repsLabel(target.repMin, target.repMax)}`, weight]
		.filter(Boolean)
		.join(' · ');
}

export function cardChips(card: Card): string[] {
	const chips: string[] = [];
	if (card.target?.sideMode === 'each_leg') chips.push(t('chip.eachLeg'));
	if (card.target?.sideMode === 'each_arm') chips.push(t('chip.eachArm'));
	if (card.straps === 'with') chips.push(t('chip.straps'));
	if (card.straps === 'without') chips.push(t('chip.noStraps'));
	if (card.belt) chips.push(t('chip.belt'));
	if (card.band) chips.push(t('chip.band'));
	return chips;
}
