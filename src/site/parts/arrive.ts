/** For the `ref` of a part that has an `id`. The browser looks for "#found" before the page is drawn, so this goes there again. */
export const arrive = (part: HTMLElement | null): void => {
  if (part && location.hash === `#${part.id}`) part.scrollIntoView();
};
