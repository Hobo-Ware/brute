const SALT_TEXT = 'brute-backup-v1';
const KEY_INFO = 'brute-backup-key';
const IV_BYTES = 12;

export type Envelope =
	| { v: 1; gzip: true; encrypted: true; iv: string; data: string }
	| { v: 1; gzip: true; encrypted: false; data: string };

export class CloudCryptoError extends Error {}

const encoder = new TextEncoder();

export function toBase64(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
	const binary = atob(text);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
	return bytes;
}

export async function prfSalt(): Promise<Uint8Array<ArrayBuffer>> {
	return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(SALT_TEXT)));
}

export async function deriveKey(prfOutput: BufferSource): Promise<CryptoKey> {
	const material = await crypto.subtle.importKey('raw', prfOutput, 'HKDF', false, ['deriveKey']);
	return crypto.subtle.deriveKey(
		{ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(), info: encoder.encode(KEY_INFO) },
		material,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
}

async function pipe(
	bytes: Uint8Array<ArrayBuffer>,
	stream: CompressionStream | DecompressionStream
): Promise<Uint8Array<ArrayBuffer>> {
	const out = new Blob([bytes]).stream().pipeThrough(stream);
	return new Uint8Array(await new Response(out).arrayBuffer());
}

export async function seal(text: string, key: CryptoKey | null): Promise<Envelope> {
	const bytes = await pipe(encoder.encode(text), new CompressionStream('gzip'));
	if (!key) return { v: 1, encrypted: false, gzip: true, data: toBase64(bytes) };
	const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
	const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes);
	return {
		v: 1,
		encrypted: true,
		gzip: true,
		iv: toBase64(iv),
		data: toBase64(new Uint8Array(cipher))
	};
}

export function parseEnvelope(text: string): Envelope {
	let raw: unknown;
	try {
		raw = JSON.parse(text);
	} catch {
		throw new CloudCryptoError('not json');
	}
	const e = raw as Partial<Record<string, unknown>> | null;
	if (!e || e.v !== 1 || e.gzip !== true || typeof e.data !== 'string') {
		throw new CloudCryptoError('not a backup');
	}
	if (e.encrypted === false) return { v: 1, encrypted: false, gzip: true, data: e.data };
	if (e.encrypted === true && typeof e.iv === 'string') {
		return { v: 1, encrypted: true, gzip: true, iv: e.iv, data: e.data };
	}
	throw new CloudCryptoError('not a backup');
}

export async function open(envelope: Envelope, key: CryptoKey | null): Promise<string> {
	try {
		let bytes = fromBase64(envelope.data);
		if (envelope.encrypted) {
			if (!key) throw new CloudCryptoError('missing key');
			bytes = new Uint8Array(
				await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, key, bytes)
			);
		}
		return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip')));
	} catch (e) {
		throw e instanceof CloudCryptoError ? e : new CloudCryptoError('cannot decrypt');
	}
}
