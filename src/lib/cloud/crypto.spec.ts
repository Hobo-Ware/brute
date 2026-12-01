import { describe, expect, it } from 'vitest';
import {
	CloudCryptoError,
	deriveKey,
	open,
	parseEnvelope,
	prfSalt,
	seal,
	toBase64,
	type Envelope
} from './crypto.ts';

const prf = (fill: number) => new Uint8Array(32).fill(fill);
const sample = JSON.stringify({ app: 'brute', routines: [{ name: 'Demo Day' }], note: 'зал' });

describe('backup encryption', () => {
	it('derives the same salt every time from the fixed text', async () => {
		const a = await prfSalt();
		const b = await prfSalt();
		expect(toBase64(a)).toBe(toBase64(b));
		expect(a.byteLength).toBe(32);
	});

	it('round trips text, including non-latin characters', async () => {
		const key = await deriveKey(prf(7));
		const envelope = await seal(sample, key);
		expect(envelope.encrypted).toBe(true);
		expect(await open(envelope, key)).toBe(sample);
	});

	it('opens with a key derived again from the same PRF output', async () => {
		const envelope = await seal(sample, await deriveKey(prf(7)));
		expect(await open(envelope, await deriveKey(prf(7)))).toBe(sample);
	});

	it('does not open with a key from different PRF output', async () => {
		const envelope = await seal(sample, await deriveKey(prf(7)));
		await expect(open(envelope, await deriveKey(prf(8)))).rejects.toBeInstanceOf(CloudCryptoError);
	});

	it('uses a fresh iv for every upload', async () => {
		const key = await deriveKey(prf(7));
		const a = await seal(sample, key);
		const b = await seal(sample, key);
		expect(a.encrypted && b.encrypted && a.iv !== b.iv).toBe(true);
	});

	it('keeps the key non-extractable', async () => {
		const key = await deriveKey(prf(7));
		expect(key.extractable).toBe(false);
		await expect(crypto.subtle.exportKey('raw', key)).rejects.toThrow();
	});

	it('rejects tampered ciphertext', async () => {
		const key = await deriveKey(prf(7));
		const envelope = await seal(sample, key);
		if (!envelope.encrypted) throw new Error('expected an encrypted envelope');
		const bytes = Uint8Array.from(atob(envelope.data), (c) => c.charCodeAt(0));
		bytes[0] ^= 1;
		const tampered: Envelope = { ...envelope, data: toBase64(bytes) };
		await expect(open(tampered, key)).rejects.toBeInstanceOf(CloudCryptoError);
	});

	it('rejects a tampered iv', async () => {
		const key = await deriveKey(prf(7));
		const envelope = await seal(sample, key);
		if (!envelope.encrypted) throw new Error('expected an encrypted envelope');
		const tampered: Envelope = { ...envelope, iv: toBase64(new Uint8Array(12)) };
		await expect(open(tampered, key)).rejects.toBeInstanceOf(CloudCryptoError);
	});

	it('refuses an encrypted envelope when there is no key', async () => {
		const envelope = await seal(sample, await deriveKey(prf(7)));
		await expect(open(envelope, null)).rejects.toBeInstanceOf(CloudCryptoError);
	});
});

describe('compression', () => {
	const big = JSON.stringify({
		rows: Array.from({ length: 2000 }, (_, i) => ({ i, name: 'Demo Day' }))
	});

	it('shrinks the upload and still round trips, encrypted and plain', async () => {
		const key = await deriveKey(prf(7));
		const sealed = await seal(big, key);
		const plain = await seal(big, null);
		expect(sealed.data.length).toBeLessThan(big.length / 5);
		expect(plain.data.length).toBeLessThan(big.length / 5);
		expect(await open(sealed, key)).toBe(big);
		expect(await open(plain, null)).toBe(big);
	});

	it('rejects a plain envelope whose data is not gzip', async () => {
		const notGzip: Envelope = {
			v: 1,
			encrypted: false,
			gzip: true,
			data: toBase64(new Uint8Array(8))
		};
		await expect(open(notGzip, null)).rejects.toBeInstanceOf(CloudCryptoError);
	});
});

describe('plain fallback format', () => {
	it('marks the envelope as not encrypted and has no iv', async () => {
		const envelope = await seal(sample, null);
		expect(envelope).toEqual({
			v: 1,
			encrypted: false,
			gzip: true,
			data: expect.any(String) as string
		});
		expect('iv' in envelope).toBe(false);
	});

	it('round trips without a key', async () => {
		expect(await open(await seal(sample, null), null)).toBe(sample);
	});

	it('survives a trip through JSON text', async () => {
		const text = JSON.stringify(await seal(sample, null));
		expect(await open(parseEnvelope(text), null)).toBe(sample);
	});
});

describe('parseEnvelope', () => {
	it('accepts both formats', () => {
		expect(
			parseEnvelope('{"v":1,"encrypted":true,"gzip":true,"iv":"a","data":"b"}').encrypted
		).toBe(true);
		expect(parseEnvelope('{"v":1,"encrypted":false,"gzip":true,"data":"b"}').encrypted).toBe(false);
	});

	it.each([
		'nope',
		'null',
		'{"v":2,"encrypted":false,"gzip":true,"data":"b"}',
		'{"v":1,"encrypted":false,"data":"b"}',
		'{"v":1,"encrypted":true,"gzip":true,"data":"b"}',
		'{"v":1,"encrypted":"yes","gzip":true,"data":"b"}',
		'{"v":1,"encrypted":false,"gzip":true}'
	])('rejects %s', (text) => {
		expect(() => parseEnvelope(text)).toThrow(CloudCryptoError);
	});
});
