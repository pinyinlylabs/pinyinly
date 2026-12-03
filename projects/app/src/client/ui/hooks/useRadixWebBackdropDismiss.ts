import { useEventCallback } from "@/client/ui/hooks/useEventCallback";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

export interface RadixWebPointerDownOutsideEvent {
  detail?: {
    originalEvent?: Event;
  };
  preventDefault: () => void;
}

/**
 * Defers Radix web backdrop dismissal until `touchend` / `click` completes on
 * the backdrop so the pointer release does not tap through to elements below.
 */
export function useRadixWebBackdropDismiss({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const backdropRef = useRef<unknown>(null);
  const [backdropNode, setBackdropNode] = useState<unknown>(null);
  const pointerDownOnBackdropRef = useRef(false);
  const dismiss = useEventCallback(onDismiss);

  function setBackdropRef(node: unknown) {
    backdropRef.current = node;
    setBackdropNode(node);
  }

  useEffect(() => {
    pointerDownOnBackdropRef.current = false;
  }, [open]);

  useEffect(() => {
    if (
      Platform.OS !== `web` ||
      !open ||
      typeof HTMLElement === `undefined` ||
      !(backdropNode instanceof HTMLElement)
    ) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button === 0) {
        pointerDownOnBackdropRef.current = true;
      }
    };

    const onPointerCancel = () => {
      pointerDownOnBackdropRef.current = false;
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!pointerDownOnBackdropRef.current) {
        return;
      }
      pointerDownOnBackdropRef.current = false;
      if (event.cancelable) {
        event.preventDefault();
      }
      event.stopPropagation();
      dismiss();
    };

    const onClick = (event: MouseEvent) => {
      event.stopPropagation();
      event.preventDefault();
      if (!pointerDownOnBackdropRef.current) {
        return;
      }
      pointerDownOnBackdropRef.current = false;
      dismiss();
    };

    backdropNode.addEventListener(`pointerdown`, onPointerDown);
    backdropNode.addEventListener(`pointercancel`, onPointerCancel);
    backdropNode.addEventListener(`touchend`, onTouchEnd, { passive: false });
    backdropNode.addEventListener(`click`, onClick);

    return () => {
      backdropNode.removeEventListener(`pointerdown`, onPointerDown);
      backdropNode.removeEventListener(`pointercancel`, onPointerCancel);
      backdropNode.removeEventListener(`touchend`, onTouchEnd);
      backdropNode.removeEventListener(`click`, onClick);
    };
  }, [open, backdropNode, dismiss]);

  function onPointerDownOutside(event: RadixWebPointerDownOutsideEvent) {
    if (Platform.OS !== `web`) {
      return;
    }
    const originalEvent = event.detail?.originalEvent;
    const button =
      originalEvent != null && `button` in originalEvent
        ? (originalEvent as { button?: number }).button
        : undefined;
    const target = originalEvent?.target;
    const backdrop = backdropRef.current;

    if (
      button === 0 &&
      typeof Node !== `undefined` &&
      target instanceof Node &&
      backdrop instanceof Node &&
      backdrop.contains(target)
    ) {
      pointerDownOnBackdropRef.current = true;
      event.preventDefault();
    }
  }

  return {
    setBackdropRef,
    onPointerDownOutside,
  };
}
