// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import { use, useState } from "react";
import type { PropsWithChildren } from "react";
import { describe, expect, test, vi } from "vitest";
import { LibraryPageEditModeContext } from "#client/ui/LibraryPageEditModeContext.ts";
import { LibraryTitledBox } from "#client/ui/LibraryTitledBox.tsx";

function TestLibraryPageEditModeProvider({ children }: PropsWithChildren) {
  const [isEditMode, setIsEditMode] = useState(false);

  return (
    <LibraryPageEditModeContext.Provider
      value={{ isEditPageEnabled: true, isEditMode, setIsEditMode }}
    >
      {children}
    </LibraryPageEditModeContext.Provider>
  );
}

function EditModeToggle() {
  const libraryPageEditMode = use(LibraryPageEditModeContext);

  if (libraryPageEditMode == null) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        libraryPageEditMode.setIsEditMode(!libraryPageEditMode.isEditMode);
      }}
    >
      Edit page
    </button>
  );
}

describe(`LibraryTitledBox`, () => {
  test(`hides its edit button until library page edit mode is enabled`, () => {
    const onEditingChange = vi.fn();

    render(
      <TestLibraryPageEditModeProvider>
        <EditModeToggle />
        <LibraryTitledBox
          title="Remember the meaning"
          onEditingChange={onEditingChange}
        >
          Meaning content
        </LibraryTitledBox>
      </TestLibraryPageEditModeProvider>,
    );

    const editButton = screen.getByText(`Edit`);
    expect(editButton).not.toBeVisible();

    fireEvent.click(screen.getByText(`Edit page`));
    expect(editButton).toBeVisible();

    fireEvent.click(screen.getByText(`Edit page`));
    expect(editButton).not.toBeVisible();

    fireEvent.click(screen.getByText(`Edit page`));
    fireEvent.click(screen.getByText(`Edit`));
    expect(onEditingChange).toHaveBeenCalledWith(true);
  });

  test(`keeps edit buttons visible outside a library page`, () => {
    render(
      <LibraryTitledBox title="Model sheet" onEditingChange={() => {}}>
        Model content
      </LibraryTitledBox>,
    );

    expect(screen.getByText(`Edit`)).toBeInTheDocument();
  });
});
