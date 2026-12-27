declare global {
  interface Navigator {
    // iPhone and iPad only.
    standalone?: boolean;
  }
}

// Whether the site was opened from its own icon (a phone's home screen, or
// installed on a computer) rather than in a browser tab.
export function openedFromIcon(win: Pick<Window, "matchMedia" | "navigator">): boolean {
  return win.navigator.standalone === true || win.matchMedia("(display-mode: standalone)").matches;
}
