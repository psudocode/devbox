/** Thin seam over `location.reload()` so tests can replace it (jsdom cannot navigate). */
export function reloadPage(): void {
  window.location.reload();
}
