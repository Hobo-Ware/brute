export function edgeFade(el: HTMLElement): () => void {
	const update = () => {
		const max = el.scrollWidth - el.clientWidth;
		el.classList.toggle('more-left', el.scrollLeft > 2);
		el.classList.toggle('more-right', el.scrollLeft < max - 2);
	};
	update();
	el.addEventListener('scroll', update, { passive: true });
	const resize = new ResizeObserver(update);
	resize.observe(el);
	return () => {
		el.removeEventListener('scroll', update);
		resize.disconnect();
	};
}
