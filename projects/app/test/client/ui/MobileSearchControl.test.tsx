// @vitest-environment happy-dom

import { MobileSearchControl } from "#client/ui/MobileSearchControl.tsx";
import { act, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, test, vi } from "vitest";

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: () => null,
}));

vi.mock(`#client/ui/PageSheetModal.tsx`, async () => {
  const { useEffect } = await import(`react`);

  return {
    PageSheetModal: ({
      children,
      onDismiss,
    }: {
      children: (options: { dismiss: () => void }) => ReactNode;
      onDismiss: () => void;
    }) => {
      useEffect(() => {
        const previousActiveElement = document.activeElement;
        return () => {
          if (
            previousActiveElement instanceof HTMLElement &&
            document.contains(previousActiveElement)
          ) {
            previousActiveElement.focus();
          }
        };
      }, []);

      return <div role="dialog">{children({ dismiss: onDismiss })}</div>;
    },
  };
});

vi.mock(`#client/ui/QuickSearchResults.tsx`, () => ({
  QuickSearchResults: () => <div>Search results</div>,
}));

describe(`MobileSearchControl`, () => {
  test(`opens directly from the header search input and stays closed on dismiss`, () => {
    render(<MobileSearchControl />);

    const openSearchInput = screen.getByLabelText(`Open search`);
    act(() => {
      openSearchInput.focus();
    });

    expect(screen.getByRole(`dialog`)).toBeInTheDocument();
    expect(screen.getByText(`Search results`)).toBeInTheDocument();
    const closeButton = screen.getByLabelText(`Close search`);
    const searchInput = screen.getByLabelText(`Search`);
    expect(searchInput).toHaveFocus();
    expect(
      closeButton.compareDocumentPosition(searchInput) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    fireEvent.click(closeButton);

    expect(screen.queryByRole(`dialog`)).not.toBeInTheDocument();
    expect(screen.queryByText(`Search results`)).not.toBeInTheDocument();
    expect(openSearchInput).not.toHaveFocus();

    act(() => {
      openSearchInput.focus();
    });

    expect(screen.getByRole(`dialog`)).toBeInTheDocument();
  });
});
