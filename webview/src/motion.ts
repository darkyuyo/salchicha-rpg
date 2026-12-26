import { ref } from 'vue';

const query = window.matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = ref(query.matches);
query.addEventListener('change', () => (reducedMotion.value = query.matches));

export const FRAME_MS = 1000 / 12;

/** Calls `draw` 12 times per second, only while the element can be seen. */
export function animate(element: Element, draw: () => void): () => void {
  let timer: number | undefined;
  let onScreen = true;
  const update = (): void => {
    const run = onScreen && document.visibilityState === 'visible';
    if (run && timer === undefined) timer = window.setInterval(draw, FRAME_MS);
    if (!run) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
  const observer = new IntersectionObserver((entries) => {
    onScreen = entries.at(-1)?.isIntersecting ?? true;
    update();
  });
  observer.observe(element);
  document.addEventListener('visibilitychange', update);
  update();
  return () => {
    onScreen = false;
    update();
    observer.disconnect();
    document.removeEventListener('visibilitychange', update);
  };
}
