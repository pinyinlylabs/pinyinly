// @vitest-environment happy-dom

import { render, screen, fireEvent } from "@testing-library/react";
import type { HanziText } from "#data/model.ts";
import { wikiAiExplanationUserToggleSetting } from "#data/userSettings.ts";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { WikiAiExplanation } from "#client/ui/WikiAiExplanation.tsx";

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

describe(`WikiAiExplanation`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  test(`renders nothing when the experimental flag is disabled`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: false,
    });
    const hanzi = `你` as HanziText;

    const { container } = render(<WikiAiExplanation hanzi={hanzi} />);

    expect(container).toBeEmptyDOMElement();
    expect(useUserSettingToggleMock).toHaveBeenCalledWith(
      wikiAiExplanationUserToggleSetting,
    );
    expect(useQueryMock).not.toHaveBeenCalled();
  });

  test(`renders nothing while the experimental flag is loading`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: true,
      isEnabled: true,
    });
    const hanzi = `你` as HanziText;

    const { container } = render(<WikiAiExplanation hanzi={hanzi} />);

    expect(container).toBeEmptyDOMElement();
    expect(useQueryMock).not.toHaveBeenCalled();
  });

  test(`renders nothing when no wiki MDX exists`, () => {
    useUserSettingToggleMock.mockReturnValue({
      isLoading: false,
      isEnabled: true,
    });
    useQueryMock.mockReturnValue({ data: null });
    const hanzi = `你` as HanziText;

    const { container } = render(<WikiAiExplanation hanzi={hanzi} />);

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

    render(<WikiAiExplanation hanzi={hanzi} />);

    expect(screen.getByText(`AI explanation`)).toBeInTheDocument();
    expect(screen.getByText(`Generated explanation`)).toBeInTheDocument();
    expect(screen.getByText(`Expand`)).toBeInTheDocument();

    const content = screen.getByTestId(`wiki-ai-explanation-content`);

    expect(content.style.maxHeight).toBe(`${collapsedMaxHeight}px`);

    fireEvent.click(screen.getByText(`Expand`));

    expect(screen.getByText(`Collapse`)).toBeInTheDocument();
    expect(content.style.maxHeight).toBe(``);

    fireEvent.click(screen.getByText(`Collapse`));

    expect(screen.getByText(`Expand`)).toBeInTheDocument();
    expect(content.style.maxHeight).toBe(`${collapsedMaxHeight}px`);
  });
});
