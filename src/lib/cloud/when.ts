export function agoText(iso: string, now: Date, locale: string): string {
	const minutes = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
	const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
	if (minutes < 1) return rtf.format(0, 'second');
	if (minutes < 60) return rtf.format(-minutes, 'minute');
	if (minutes < 24 * 60) return rtf.format(-Math.round(minutes / 60), 'hour');
	if (minutes < 7 * 24 * 60) return rtf.format(-Math.round(minutes / (24 * 60)), 'day');
	return new Date(iso).toLocaleDateString(locale, {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
}
