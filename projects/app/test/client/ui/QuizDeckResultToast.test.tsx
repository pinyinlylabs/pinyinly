// @vitest-environment happy-dom

import { QuizDeckResultToast } from "#client/ui/QuizDeckResultToast.tsx";
import { RatingReason } from "#client/ui/QuizDeckRatingReason.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactElement, ReactNode } from "react";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock(`react-native-reanimated`, () => ({
  Easing: {
    quad: vi.fn(),
  },
  Keyframe: class {
    duration() {
      return this;
    }
  },
}));

vi.mock(`#client/ui/NativeOnlyAnimatedView.tsx`, () => ({
  NativeOnlyAnimatedView: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(`#client/ui/Suspense.tsx`, () => ({
  Suspense: ({ children }: PropsWithChildren) => <>{children}</>,
}));

vi.mock(`#client/ui/SkillAnswerText.tsx`, () => ({
  SkillAnswerText: () => <span>Correct answer</span>,
}));

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon, size }: { icon: string; size?: number }) => (
    <span data-icon={icon} data-size={size} />
  ),
}));

vi.mock(`#client/ui/RectButton.tsx`, () => ({
  RectButton: ({
    iconStart,
    accessibilityLabel,
    onPress,
    children,
  }: {
    iconStart?: string;
    accessibilityLabel?: string;
    onPress?: (event: unknown) => void;
    children?: ReactNode;
  }) => (
    <button
      type="button"
      aria-label={accessibilityLabel}
      data-icon-start={iconStart}
      onClick={(event) => {
        onPress?.(event);
      }}
    >
      {children}
    </button>
  ),
}));

vi.mock(`#client/ui/DropdownMenu.tsx`, async () => {
  const React = await import(`react`);
  const MenuContext = React.createContext<{
    open: boolean;
    setOpen: (open: boolean) => void;
  }>({ open: false, setOpen: () => {} });
  const SubMenuContext = React.createContext<{
    open: boolean;
    setOpen: (open: boolean) => void;
  }>({ open: false, setOpen: () => {} });

  function Root({ children }: PropsWithChildren) {
    const [open, setOpen] = React.useState(false);
    return (
      <MenuContext.Provider value={{ open, setOpen }}>
        {children}
      </MenuContext.Provider>
    );
  }

  function Trigger({
    children,
  }: {
    children: ReactElement<{ onPress?: (event: unknown) => void }>;
  }) {
    const menu = React.useContext(MenuContext);
    const childOnPress = children.props.onPress;
    return React.cloneElement(children, {
      onPress: (event: unknown) => {
        childOnPress?.(event);
        menu.setOpen(!menu.open);
      },
    });
  }

  function Content({ children }: PropsWithChildren) {
    const menu = React.useContext(MenuContext);
    return menu.open ? <div role="menu">{children}</div> : null;
  }

  function Item({
    children,
    onPress,
  }: PropsWithChildren<{ onPress?: () => void }>) {
    const menu = React.useContext(MenuContext);
    return (
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          onPress?.();
          menu.setOpen(false);
        }}
      >
        {children}
      </button>
    );
  }

  function Sub({ children }: PropsWithChildren) {
    const [open, setOpen] = React.useState(false);
    return (
      <SubMenuContext.Provider value={{ open, setOpen }}>
        <div>{children}</div>
      </SubMenuContext.Provider>
    );
  }

  function SubTrigger({ children }: PropsWithChildren) {
    const sub = React.useContext(SubMenuContext);
    return (
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          sub.setOpen(!sub.open);
        }}
      >
        {children}
      </button>
    );
  }

  function SubContent({ children }: PropsWithChildren) {
    const sub = React.useContext(SubMenuContext);
    return sub.open ? <div role="menu">{children}</div> : null;
  }

  return {
    DropdownMenu: Object.assign(Root, {
      Trigger,
      Content,
      Item,
      Sub,
      SubTrigger,
      SubContent,
    }),
  };
});

afterEach(() => {
  cleanup();
});

describe(`QuizDeckResultToast`, () => {
  test(`uses more-horizontal trigger and undo icon when onReportWrongRating is omitted`, () => {
    const onChangeAnswer = vi.fn();

    render(
      <QuizDeckResultToast
        skill="hp:test:meaning"
        ratingReason={RatingReason.Good}
        disableAnimation
        onChangeAnswer={onChangeAnswer}
      />,
    );

    const trigger = screen.getByRole(`button`, { name: `More options` });
    expect(trigger.getAttribute(`data-icon-start`)).toBe(`more-horizontal`);
    expect(
      screen.queryByRole(`button`, { name: `Report a problem` }),
    ).toBeNull();

    fireEvent.click(trigger);

    const changeAnswerItem = screen.getByRole(`menuitem`, {
      name: `Change answer`,
    });
    const undoIcon = changeAnswerItem.querySelector(`[data-icon="undo"]`);
    expect(undoIcon?.getAttribute(`data-size`)).toBe(`16`);
    expect(
      screen.queryByRole(`menuitem`, { name: `Report a problem` }),
    ).toBeNull();

    fireEvent.click(changeAnswerItem);
    expect(onChangeAnswer).toHaveBeenCalledTimes(1);
  });

  test(`still uses more-horizontal trigger and adds flag icon in menu when onReportWrongRating is provided`, () => {
    const onChangeAnswer = vi.fn();
    const onReportWrongRating = vi.fn();

    render(
      <QuizDeckResultToast
        skill="hp:test:meaning"
        ratingReason={RatingReason.Good}
        disableAnimation
        onChangeAnswer={onChangeAnswer}
        onReportWrongRating={onReportWrongRating}
      />,
    );

    const trigger = screen.getByRole(`button`, { name: `More options` });
    expect(trigger.getAttribute(`data-icon-start`)).toBe(`more-horizontal`);
    expect(
      screen.queryByRole(`button`, { name: `Report a problem` }),
    ).toBeNull();

    fireEvent.click(trigger);

    const changeAnswerItem = screen.getByRole(`menuitem`, {
      name: `Change answer`,
    });
    expect(
      changeAnswerItem
        .querySelector(`[data-icon="undo"]`)
        ?.getAttribute(`data-size`),
    ).toBe(`16`);

    const reportItem = screen.getByRole(`menuitem`, {
      name: `Report a problem`,
    });
    expect(
      reportItem.querySelector(`[data-icon="flag"]`)?.getAttribute(`data-size`),
    ).toBe(`16`);

    fireEvent.click(reportItem);
    const wrongRatingItem = screen.getByRole(`menuitem`, {
      name: `Wrong rating`,
    });
    fireEvent.click(wrongRatingItem);
    expect(onReportWrongRating).toHaveBeenCalledTimes(1);
  });
});
