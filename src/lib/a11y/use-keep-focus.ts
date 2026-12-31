import { useCallback, useEffect, useRef } from "react";

/**
 * Keeps keyboard focus inside a list whose items move or disappear.
 *
 * Moving a row to the end disables the button that was just pressed, and
 * removing a row deletes it; in both cases the browser drops focus to the top
 * of the page and a keyboard user has to tab all the way back. Give each
 * button a `data-focus-key`, call `keepFocusOn` with the keys to try in order
 * just before changing the list, and focus lands there after the re-render.
 * If none of them can take focus, the list itself does (it needs
 * `tabIndex={-1}`).
 */
export function useKeepFocus<T extends HTMLElement>() {
  const listRef = useRef<T>(null);
  const pending = useRef<string[] | null>(null);

  // No dependency list on purpose: it has to run after whichever render
  // follows the change, and does nothing unless a change asked for it.
  useEffect(() => {
    const keys = pending.current;
    const list = listRef.current;
    if (!keys || !list) return;
    pending.current = null;

    const buttons = Array.from(
      list.querySelectorAll<HTMLButtonElement>("button[data-focus-key]"),
    );
    const target = keys
      .map((key) => buttons.find((b) => b.dataset.focusKey === key))
      .find((button) => button !== undefined && !button.disabled);
    (target ?? list).focus();
  });

  const keepFocusOn = useCallback((...keys: string[]) => {
    pending.current = keys;
  }, []);

  return { listRef, keepFocusOn };
}
