import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup.ts';

describe('renamed app', () => {
	it('reads backups made under the old liftpop name', () => {
		const backup = parseBackup({ app: 'liftpop', version: 1, exercises: [], routines: [] });
		expect(backup.app).toBe('brute');
	});
});
