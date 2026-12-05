const SIGN_IN_PAGE = 'https://auth.hoboware.dev/';

export function signInUrl(returnTo: string): string {
	return `${SIGN_IN_PAGE}?return_to=${encodeURIComponent(returnTo)}`;
}
