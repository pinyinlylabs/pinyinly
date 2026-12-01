// @vitest-environment happy-dom

import { HeaderProvider } from "#client/ui/HeaderProvider.tsx";
import { WikiHanziModalImpl } from "#client/ui/WikiHanziModalImpl.tsx";
import type { HanziText } from "#data/model.ts";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";

vi.mock(`expo-router`, () => ({
  useIsFocused: () => true,
}));

vi.mock(`#client/ui/WikiHanziBody.tsx`, () => ({
  WikiHanziBody: ({ hanzi }: { hanzi: string }) => (
    <>
      <HeaderProvider.DefaultTitle title={hanzi} />
      <HeaderProvider.ActionsPortal>
        <button type="button">Page action</button>
      </HeaderProvider.ActionsPortal>
    </>
  ),
}));

afterEach(() => {
  cleanup();
});

describe(`WikiHanziModalImpl`, () => {
  test(`renders close button on the top-left and page actions on the top-right`, () => {
    const onDismiss = vi.fn();

    render(
      <WikiHanziModalImpl
        hanzi={`上` as HanziText}
        onDismiss={onDismiss}
        onModalDismiss={vi.fn()}
      />,
    );

    const closeButton = screen.getByLabelText(`Close`);
    const title = screen.getByText(`上`);
    const pageAction = screen.getByRole(`button`, { name: `Page action` });

    expect(
      closeButton.compareDocumentPosition(title) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      title.compareDocumentPosition(pageAction) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(closeButton);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
