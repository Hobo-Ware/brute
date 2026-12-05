import { afterEach, describe, expect, it, vi } from 'vitest';
import { deriveKey, open, prfSalt, seal } from './crypto.ts';
import { hobopassKey } from './hobopassKey.ts';

const prfOutput = new Uint8Array(32).fill(9);

const credentialWith = (results: object) =>
	({ getClientExtensionResults: () => results }) as unknown as PublicKeyCredential;

afterEach(() => vi.restoreAllMocks());

describe('hobopassKey', () => {
	it('asks the shared passkey for PRF on the app salt, without any server check', async () => {
		const get = vi.fn(() =>
			Promise.resolve(credentialWith({ prf: { results: { first: prfOutput } } }))
		);
		await hobopassKey({ get });
		const options = (get.mock.calls[0] as unknown as [CredentialRequestOptions])[0].publicKey;
		expect(options?.rpId).toBe('hoboware.dev');
		expect(options?.userVerification).toBe('required');
		expect(options?.allowCredentials).toEqual([]);
		expect((options?.challenge as Uint8Array).byteLength).toBe(32);
		expect(options?.extensions).toEqual({ prf: { eval: { first: await prfSalt() } } });
	});

	it('derives the same key as deriveKey from the PRF output', async () => {
		const key = await hobopassKey({
			get: () => Promise.resolve(credentialWith({ prf: { results: { first: prfOutput } } }))
		});
		expect(key).not.toBeNull();
		const envelope = await seal('hello', key);
		expect(await open(envelope, await deriveKey(prfOutput))).toBe('hello');
	});

	it('answers null when the passkey gives no PRF output', async () => {
		expect(await hobopassKey({ get: () => Promise.resolve(credentialWith({})) })).toBeNull();
		expect(
			await hobopassKey({ get: () => Promise.resolve(credentialWith({ prf: { enabled: true } })) })
		).toBeNull();
		expect(await hobopassKey({ get: () => Promise.resolve(null) })).toBeNull();
	});

	it('passes a cancelled prompt on to the caller', async () => {
		const cancelled = new DOMException('no', 'NotAllowedError');
		await expect(hobopassKey({ get: () => Promise.reject(cancelled) })).rejects.toBe(cancelled);
	});
});
