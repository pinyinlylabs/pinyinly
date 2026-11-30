import type { BreadcrumbsProps } from "@/client/ui/Breadcrumbs";
import { Breadcrumbs } from "@/client/ui/Breadcrumbs";
import { HeaderContext } from "@/client/ui/contexts";
import type {
  HeaderSlotEntry,
  HeaderTitleScrollTriggerState,
} from "@/client/ui/contexts";
import { maxK } from "@pinyinly/lib/collections";
import { useIsFocused } from "expo-router";
import type { Dispatch, PropsWithChildren, SetStateAction } from "react";
import { use, useId, useLayoutEffect, useState } from "react";
import type { TextProps } from "react-native";
import { Text } from "@/client/ui/Text";
import { View } from "@/client/ui/View";
import { tv } from "tailwind-variants";

function useHeaderContextOrThrow() {
  const context = use(HeaderContext);
  if (context == null) {
    throw new Error(
      `HeaderProvider compound components must be used within a HeaderProvider`,
    );
  }
  return context;
}

function createSlotActions(
  setEntries: Dispatch<SetStateAction<readonly HeaderSlotEntry[]>>,
) {
  return {
    upsert: (entry: HeaderSlotEntry) => {
      setEntries((current) => {
        const last = current.at(-1);
        if (last?.id === entry.id && Object.is(last.content, entry.content)) {
          return current;
        }
        const next = current.filter((item) => item.id !== entry.id);
        return [...next, entry];
      });
    },
    remove: (id: string) => {
      setEntries((current) => {
        if (!current.some((entry) => entry.id === id)) {
          return current;
        }
        return current.filter((entry) => entry.id !== id);
      });
    },
  };
}

function HeaderProvider({
  children,
  actionsSlotEnabled = false,
  breadcrumbsSlotEnabled = false,
}: PropsWithChildren<{
  actionsSlotEnabled?: boolean;
  breadcrumbsSlotEnabled?: boolean;
}>) {
  const [titleScrollTriggerStates, setTitleScrollTriggerStates] = useState<
    readonly HeaderTitleScrollTriggerState[]
  >([]);
  const [defaultTitle, setDefaultTitle] = useState<string | null>(null);
  const [actionsEntries, setActionsEntries] = useState<
    readonly HeaderSlotEntry[]
  >([]);
  const [actionsActions] = useState(() => createSlotActions(setActionsEntries));
  const [breadcrumbsEntries, setBreadcrumbsEntries] = useState<
    readonly HeaderSlotEntry[]
  >([]);
  const [breadcrumbsActions] = useState(() =>
    createSlotActions(setBreadcrumbsEntries),
  );

  const activeTitleScrollTriggerState = maxK(
    titleScrollTriggerStates.filter(
      (state) => state.top != null && state.top <= 0,
    ),
    1,
    (state) => state.top ?? Number.NEGATIVE_INFINITY,
  )[0];

  const title = activeTitleScrollTriggerState?.title ?? defaultTitle;
  const showTitle =
    activeTitleScrollTriggerState != null || defaultTitle != null;
  const actionsSlotContent = actionsEntries.at(-1)?.content ?? null;
  const hasActions = actionsSlotContent != null;
  const breadcrumbsSlotContent = breadcrumbsEntries.at(-1)?.content ?? null;
  const hasBreadcrumbs = breadcrumbsSlotContent != null;

  return (
    <HeaderContext.Provider
      value={{
        title,
        showTitle,
        defaultTitle,
        setDefaultTitle,
        upsertTitleScrollTriggerState: (state) => {
          setTitleScrollTriggerStates((current) => {
            const next = current.filter((item) => item.id !== state.id);
            return [...next, state];
          });
        },
        removeTitleScrollTriggerState: (id) => {
          setTitleScrollTriggerStates((current) =>
            current.filter((state) => state.id !== id),
          );
        },
        actionsSlotEnabled,
        actionsSlotContent,
        hasActions,
        upsertActionsContent: actionsActions.upsert,
        removeActionsContent: actionsActions.remove,
        breadcrumbsSlotEnabled,
        breadcrumbsSlotContent,
        hasBreadcrumbs,
        upsertBreadcrumbsContent: breadcrumbsActions.upsert,
        removeBreadcrumbsContent: breadcrumbsActions.remove,
      }}
    >
      {children}
    </HeaderContext.Provider>
  );
}

function HeaderProviderScrollTrigger({ title }: { title: string }) {
  const { removeTitleScrollTriggerState, upsertTitleScrollTriggerState } =
    useHeaderContextOrThrow();
  const id = useId();
  const [element, setElement] = useState<Element | null>(null);
  const isFocused = useIsFocused();

  useLayoutEffect(() => {
    if (!isFocused) {
      removeTitleScrollTriggerState(id);
      return;
    }

    if (element == null || typeof window === `undefined`) {
      return;
    }

    const root = findNearestScrollContainer(element);
    let frame: number | null = null;

    const measure = () => {
      const top =
        root == null
          ? element.getBoundingClientRect().top
          : element.getBoundingClientRect().top -
            root.getBoundingClientRect().top;

      upsertTitleScrollTriggerState({
        id,
        title,
        top,
      });
    };

    const scheduleMeasure = () => {
      if (frame != null) {
        return;
      }

      frame = window.requestAnimationFrame(() => {
        frame = null;
        measure();
      });
    };

    const scrollTarget = root ?? window;

    scheduleMeasure();
    scrollTarget.addEventListener(`scroll`, scheduleMeasure, {
      passive: true,
    });
    window.addEventListener(`resize`, scheduleMeasure);
    window.addEventListener(`focus`, scheduleMeasure);
    document.addEventListener(`visibilitychange`, scheduleMeasure);

    const resizeObserver =
      typeof ResizeObserver === `undefined`
        ? null
        : new ResizeObserver(() => {
            scheduleMeasure();
          });

    resizeObserver?.observe(element);
    if (root != null) {
      resizeObserver?.observe(root);
    }

    return () => {
      if (frame != null) {
        window.cancelAnimationFrame(frame);
      }

      scrollTarget.removeEventListener(`scroll`, scheduleMeasure);
      window.removeEventListener(`resize`, scheduleMeasure);
      window.removeEventListener(`focus`, scheduleMeasure);
      document.removeEventListener(`visibilitychange`, scheduleMeasure);
      resizeObserver?.disconnect();
    };
  }, [
    element,
    id,
    isFocused,
    removeTitleScrollTriggerState,
    title,
    upsertTitleScrollTriggerState,
  ]);

  useLayoutEffect(() => {
    return () => {
      removeTitleScrollTriggerState(id);
    };
  }, [id, removeTitleScrollTriggerState]);

  return (
    <View
      className={`h-0 w-full`}
      ref={(element) => {
        setElement(element as Element | null);
      }}
    />
  );
}

function findNearestScrollContainer(element: Element): Element | null {
  let current = element.parentElement;
  while (current != null) {
    const style = getComputedStyle(current);
    const overflowY = style.overflowY;
    if (overflowY === `auto` || overflowY === `scroll`) {
      return current;
    }
    current = current.parentElement;
  }

  return null;
}

function HeaderProviderTitleText({
  className,
  numberOfLines,
}: {
  className?: TextProps[`className`];
  numberOfLines?: TextProps[`numberOfLines`];
}) {
  const { title, showTitle } = useHeaderContextOrThrow();

  if (title == null) {
    return null;
  }

  return (
    <Text
      className={titleTextClass({ className, show: showTitle })}
      numberOfLines={numberOfLines}
    >
      {title}
    </Text>
  );
}

function HeaderProviderDefaultTitle({ title }: { title: string }) {
  const { setDefaultTitle } = useHeaderContextOrThrow();

  useLayoutEffect(() => {
    setDefaultTitle(title);
    return () => {
      setDefaultTitle(null);
    };
  }, [title, setDefaultTitle]);

  return null;
}

function HeaderProviderActionsPortal({ children }: PropsWithChildren) {
  const context = use(HeaderContext);
  if (!context?.actionsSlotEnabled) {
    return <>{children}</>;
  }

  return (
    <HeaderProviderSlotSync
      upsert={context.upsertActionsContent}
      remove={context.removeActionsContent}
    >
      {children}
    </HeaderProviderSlotSync>
  );
}

function HeaderProviderActionsSlot() {
  const { actionsSlotContent } = useHeaderContextOrThrow();
  return <>{actionsSlotContent}</>;
}

function HeaderProviderBreadcrumbs({ children }: BreadcrumbsProps) {
  const context = use(HeaderContext);
  if (!context?.breadcrumbsSlotEnabled) {
    return <Breadcrumbs>{children}</Breadcrumbs>;
  }

  return (
    <HeaderProviderSlotSync
      upsert={context.upsertBreadcrumbsContent}
      remove={context.removeBreadcrumbsContent}
    >
      {children}
    </HeaderProviderSlotSync>
  );
}

HeaderProviderBreadcrumbs.Item = Breadcrumbs.Item;

function HeaderProviderSlotSync({
  children,
  upsert,
  remove,
}: PropsWithChildren<{
  upsert: (entry: HeaderSlotEntry) => void;
  remove: (id: string) => void;
}>) {
  const id = useId();
  const isFocused = useIsFocused();

  useLayoutEffect(() => {
    if (!isFocused) {
      remove(id);
      return;
    }

    upsert({ id, content: children });
  }, [children, id, isFocused, remove, upsert]);

  useLayoutEffect(() => {
    return () => {
      remove(id);
    };
  }, [id, remove]);

  return null;
}

function HeaderProviderBreadcrumbsSlot() {
  const { breadcrumbsSlotContent } = useHeaderContextOrThrow();
  if (breadcrumbsSlotContent == null) {
    return null;
  }

  return <Breadcrumbs>{breadcrumbsSlotContent}</Breadcrumbs>;
}

HeaderProvider.TitleText = HeaderProviderTitleText;
HeaderProvider.ScrollTrigger = HeaderProviderScrollTrigger;
HeaderProvider.DefaultTitle = HeaderProviderDefaultTitle;
HeaderProvider.ActionsPortal = HeaderProviderActionsPortal;
HeaderProvider.ActionsSlot = HeaderProviderActionsSlot;
HeaderProvider.Breadcrumbs = HeaderProviderBreadcrumbs;
HeaderProvider.BreadcrumbsSlot = HeaderProviderBreadcrumbsSlot;

export { HeaderProvider };

const titleTextClass = tv({
  base: `transition-opacity`,
  variants: {
    show: {
      true: `opacity-100`,
      false: `opacity-0`,
    },
  },
});
