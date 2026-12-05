import { deriveKey, prfSalt } from './crypto.ts';

const RP_ID = 'hoboware.dev';
const CHALLENGE_BYTES = 32;

export async function hobopassKey(
	credentials: Pick<CredentialsContainer, 'get'>
): Promise<CryptoKey | null> {
	const credential = await credentials.get({
		publicKey: {
			rpId: RP_ID,
			challenge: crypto.getRandomValues(new Uint8Array(CHALLENGE_BYTES)),
			userVerification: 'required',
			allowCredentials: [],
			extensions: { prf: { eval: { first: await prfSalt() } } }
		}
	});
	if (!credential) return null;
	const first = (credential as PublicKeyCredential).getClientExtensionResults().prf?.results?.first;
	return first ? deriveKey(first) : null;
}
