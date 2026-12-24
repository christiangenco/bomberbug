/** True on a phone or tablet: a finger is the main pointer. */
export function isTouchScreen() {
  return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}
