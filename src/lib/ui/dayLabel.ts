import type { DayInfo } from '../state/plan.ts';
import { weekdayName } from '../i18n/dates.ts';
import { t } from '../i18n/index.svelte.ts';
import { routineName } from './routineLook.ts';

export function dayLabel(day: DayInfo): string {
	const params = {
		wd: weekdayName(day.index, 'short'),
		n: Number(day.day.slice(8)),
		name: day.finished ? day.finished.routineName : routineName(day.routineId)
	};
	if (day.finished) return t('strip.done', params);
	if (!day.routineId) return t('strip.rest', params);
	return t(day.missed ? 'strip.plannedMissed' : 'strip.planned', params);
}
