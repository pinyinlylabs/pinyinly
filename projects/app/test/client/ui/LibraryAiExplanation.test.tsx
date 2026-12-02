// @vitest-environment happy-dom

import { render, screen, fireEvent } from "@testing-library/react";
import type { HanziText } from "#data/model.ts";
import { libraryAiExplanationUserToggleSetting } from "#data/userSettings.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryAiExplanation } from "#client/ui/LibraryAiExplanation.tsx";

const collapsedMaxHeight = 320;

const { useQueryMock, useUserSettingToggleMock } = vi.hoisted(() => ({
  useQueryMock: vi.fn(),
  useUserSettingToggleMock: vi.fn(),
}));

vi.mock(`@tanstack/react-query`, async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();

  return {
    ...actual,
    useQuery: useQueryMock,
  };
});

vi.mock(`#client/ui/hooks/useUserSettingToggle.ts`, () => ({
  useUserSettingToggle: useUserSettingToggleMock,
}));

describe(`LibraryAiExplanation`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders nothing when the experimental flag is disabled`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: false,
    });
    const hanzi = `你` as HanziText;

    const { container } = render(<LibraryAiExplanation hanzi={hanzi} />);

    expect(container).toBeEmptyDOMElement();
    expect(useUserSettingToggleMock).toHaveBeenCalledWith(
      libraryAiExplanationUserToggleSetting,
    );
    expect(useQueryMock).not.toHaveBeenCalled();
  });

  test(`renders nothing while the experimental flag is loading`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: true,
      isEnabled: true,
    });
    const hanzi = `你` as HanziText;

    const { container } = render(<LibraryAiExplanation hanzi={hanzi} />);

    expect(container).toBeEmptyDOMElement();
    expect(useQueryMock).not.toHaveBeenCalled();
  });

  test(`renders nothing when no library MDX exists`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: true,
    });
    useQueryMock.mockReturnValue({ data: null });
    const hanzi = `你` as HanziText;

    const { container } = render(<LibraryAiExplanation hanzi={hanzi} />);

    expect(container).toBeEmptyDOMElement();
  });

  test(`starts collapsed and toggles to full content`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: true,
    });
    useQueryMock.mockReturnValue({
      data: {
        mdast: {
          type: `root`,
          children: [
            {
              type: `paragraph`,
              children: [{ type: `text`, value: `Generated explanation` }],
            },
          ],
        },
      },
    });
    const hanzi = `你` as HanziText;

    render(<LibraryAiExplanation hanzi={hanzi} />);

    expect(screen.getByText(`AI explanation`)).toBeInTheDocument();
    expect(screen.getByText(`Generated explanation`)).toBeInTheDocument();
    expect(screen.getByText(`Expand`)).toBeInTheDocument();

    const content = screen.getByTestId(`library-ai-explanation-content`);

    expect(content.style.maxHeight).toBe(`${collapsedMaxHeight}px`);

    fireEvent.click(screen.getByText(`Expand`));

    expect(screen.getByText(`Collapse`)).toBeInTheDocument();
    expect(content.style.maxHeight).toBe(``);

    fireEvent.click(screen.getByText(`Collapse`));

    expect(screen.getByText(`Expand`)).toBeInTheDocument();
    expect(content.style.maxHeight).toBe(`${collapsedMaxHeight}px`);
  });
});
