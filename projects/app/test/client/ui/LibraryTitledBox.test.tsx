// @vitest-environment happy-dom

import { fireEvent, render, screen } from "@testing-library/react";
import { use, useState } from "react";
import type { PropsWithChildren } from "react";
import { describe, expect, test, vi } from "vitest";
import { Text } from "#client/ui/Text.tsx";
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

    expect(screen.queryByText(`Edit`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(`Edit page`));
    expect(screen.getByText(`Edit`)).toBeVisible();

    fireEvent.click(screen.getByText(`Edit page`));
    expect(screen.queryByText(`Edit`)).not.toBeInTheDocument();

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

  test(`switches tabs and preserves library page edit button behavior`, () => {
    const onEditingChange = vi.fn();

    render(
      <TestLibraryPageEditModeProvider>
        <EditModeToggle />
        <LibraryTitledBox
          title="Character"
          onEditingChange={onEditingChange}
          tabs={[
            {
              id: `components`,
              label: `Components`,
              content: <Text>Components body</Text>,
            },
            {
              id: `strokes`,
              label: `Strokes`,
              content: <Text>Strokes body</Text>,
            },
          ]}
        />
      </TestLibraryPageEditModeProvider>,
    );

    expect(screen.getByText(`Components body`)).toBeInTheDocument();
    expect(screen.queryByText(`Strokes body`)).not.toBeInTheDocument();

    expect(screen.queryByText(`Edit`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(`Edit page`));
    expect(screen.getByText(`Edit`)).toBeVisible();

    fireEvent.click(screen.getByRole(`tab`, { name: `Strokes` }));
    expect(screen.queryByText(`Components body`)).not.toBeInTheDocument();
    expect(screen.getByText(`Strokes body`)).toBeInTheDocument();

    fireEvent.click(screen.getByText(`Edit`));
    expect(onEditingChange).toHaveBeenCalledWith(true);
  });

  test(`supports per-tab onEditingChange and exits edit mode when switching tabs`, () => {
    const onMeaningEditingChange = vi.fn();
    const onPronunciationEditingChange = vi.fn();

    render(
      <TestLibraryPageEditModeProvider>
        <EditModeToggle />
        <LibraryTitledBox
          title="How to remember"
          tabs={[
            {
              id: `meaning`,
              label: `Meaning`,
              onEditingChange: onMeaningEditingChange,
              content: <Text>Meaning body</Text>,
            },
            {
              id: `pronunciation`,
              label: `Pronunciation`,
              onEditingChange: onPronunciationEditingChange,
              content: <Text>Pronunciation body</Text>,
            },
            {
              id: `notes`,
              label: `Notes`,
              content: <Text>Notes body</Text>,
            },
          ]}
        />
      </TestLibraryPageEditModeProvider>,
    );

    expect(screen.queryByText(`Edit`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(`Edit page`));
    const editButton = screen.getByText(`Edit`);
    expect(editButton).toBeVisible();

    fireEvent.click(editButton);
    expect(onMeaningEditingChange).toHaveBeenCalledWith(true);
    expect(screen.getByText(`Done`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole(`tab`, { name: `Pronunciation` }));
    expect(onMeaningEditingChange).toHaveBeenCalledWith(false);
    expect(screen.queryByText(`Done`)).not.toBeInTheDocument();
    expect(screen.getByText(`Edit`)).toBeVisible();

    fireEvent.click(screen.getByRole(`tab`, { name: `Notes` }));
    expect(screen.queryByText(`Edit`)).not.toBeInTheDocument();
    expect(screen.getByText(`Notes body`)).toBeInTheDocument();
  });
});
