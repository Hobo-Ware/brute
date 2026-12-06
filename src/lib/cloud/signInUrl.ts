const SIGN_IN_PAGE = 'https://auth.hoboware.dev/';
const SIGN_OUT_PAGE = 'https://auth.hoboware.dev/sign-out';

export function signInUrl(returnTo: string): string {
	return `${SIGN_IN_PAGE}?return_to=${encodeURIComponent(returnTo)}`;
}

export function signOutUrl(returnTo: string): string {
	return `${SIGN_OUT_PAGE}?return_to=${encodeURIComponent(returnTo)}`;
}
