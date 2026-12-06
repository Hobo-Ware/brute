import { app } from '../state/app.svelte.ts';

export function routineColor(id: string | null): string {
	return (id && app.routineMap.get(id)?.color) || '#E6E0D6';
}

export function routineName(id: string | null): string {
	return (id && app.routineMap.get(id)?.name) || '';
}
