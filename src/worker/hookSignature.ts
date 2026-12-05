const TOLERANCE_SECONDS = 5 * 60;
const HEX_SHA256 = /^[0-9a-f]{64}$/i;

function parseHeader(header: string): { t: number; v1: string } | null {
	const fields = new Map(
		header.split(',').map((part) => {
			const at = part.indexOf('=');
			return [part.slice(0, at).trim(), part.slice(at + 1).trim()] as const;
		})
	);
	const t = Number(fields.get('t'));
	const v1 = fields.get('v1');
	if (!Number.isInteger(t) || !v1 || !HEX_SHA256.test(v1)) return null;
	return { t, v1 };
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
	const bytes = new Uint8Array(hex.length / 2);
	for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	return bytes;
}

export async function isValidHookSignature({
	secret,
	header,
	body,
	nowSeconds
}: {
	secret: string;
	header: string | null;
	body: string;
	nowSeconds: number;
}): Promise<boolean> {
	if (!header) return false;
	const parsed = parseHeader(header);
	if (!parsed) return false;
	if (Math.abs(nowSeconds - parsed.t) > TOLERANCE_SECONDS) return false;
	const encoder = new TextEncoder();
	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['verify']
	);
	return crypto.subtle.verify(
		'HMAC',
		key,
		fromHex(parsed.v1),
		encoder.encode(`${parsed.t}.${body}`)
	);
}
