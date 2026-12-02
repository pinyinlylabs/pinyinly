import ms from "ms";
import type { RefObject } from "react";
import { useLayoutEffect, useRef } from "react";
import type { TextInputInstance } from "react-native";
import { Platform } from "react-native";

type UseAutoFocusRef = (
  autoFocus: boolean | undefined,
) => RefObject<TextInputInstance | null>;

/**
 * Fixes auto-focus behaviour on Safari.
 *
 * Returns a ref that can be merged with other refs using `mergeRefs`.
 */
const useAutoFocusRefWeb: UseAutoFocusRef = (autoFocus) => {
  const inputRef = useRef<TextInputInstance>(null);

  useLayoutEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const retryInterval = 100;
    const expiration = Date.now() + ms(`5s`);

    function focusOrRetry() {
      const input = inputRef.current;
      if (input == null) {
        schedule();
      } else if (
        !(input instanceof HTMLElement && document.activeElement === input)
      ) {
        input.focus();
      }
    }

    function schedule() {
      if (Date.now() < expiration) {
        // Retry focusing for up to 5 seconds, in case the input isn't mounted yet.
        timer = setTimeout(focusOrRetry, retryInterval);
      }
    }

    if (autoFocus === true) {
      const input = inputRef.current;
      if (input instanceof HTMLElement) {
        if (document.activeElement === input) {
          return;
        }
        if (input.isConnected) {
          input.focus();
          if (document.activeElement === input) {
            return;
          }
        }
      }
      schedule();
    }

    return () => {
      if (timer != null) {
        clearTimeout(timer);
      }
    };
  }, [autoFocus]);

  return inputRef;
};

const useAutoFocusRefNoOp: UseAutoFocusRef = () => {
  const inputRef = useRef<TextInputInstance>(null);
  return inputRef;
};

export const useAutoFocusRef: UseAutoFocusRef = Platform.select({
  web: useAutoFocusRefWeb,
  default: useAutoFocusRefNoOp,
});
