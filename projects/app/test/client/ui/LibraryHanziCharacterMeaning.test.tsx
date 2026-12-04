// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PropsWithChildren, ReactNode } from "react";
import type {
  HanziCharacter,
  HanziWord,
  MnemonicHanziComponent,
  StrokeSpecString,
} from "#data/model.ts";
import {
  hanziWordMeaningHintCaptionSetting,
  hanziWordMeaningHintImagePromptSetting,
  hanziWordMeaningHintImageSetting,
  hanziWordMeaningHintTextSetting,
} from "#data/userSettings.ts";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LibraryHanziCharacterMeaningContent } from "#client/ui/LibraryHanziCharacterMeaning.tsx";

const mocks = vi.hoisted(() => ({
  useHanziWordMeaningHint: vi.fn(),
  useUserSetting: vi.fn(),
  aiModalLastProps: undefined as Record<string, unknown> | undefined,
  inlineTextLastPropsBySetting: new Map<unknown, Record<string, unknown>>(),
  inlineImageLastProps: undefined as Record<string, unknown> | undefined,
}));

vi.mock(`#client/ui/hooks/useHanziWordMeaningHint.ts`, () => ({
  useHanziWordMeaningHint: mocks.useHanziWordMeaningHint,
}));

vi.mock(`#client/ui/hooks/useUserSetting.ts`, () => ({
  useUserSetting: mocks.useUserSetting,
}));

vi.mock(`#client/ui/LibraryHanziCharacterMeaningBreakdown.tsx`, () => ({
  LibraryHanziCharacterMeaningBreakdown: ({
    hanzi,
    primaryMeaningGloss,
  }: {
    hanzi: string;
    primaryMeaningGloss: string | null;
  }) => (
    <div data-testid="meaning-breakdown">
      {hanzi}:{primaryMeaningGloss ?? `none`}
    </div>
  ),
}));

vi.mock(`#client/ui/HanziDecompositionEditor.tsx`, () => ({
  HanziDecompositionEditor: () => <div data-testid="decomposition-editor" />,
}));

vi.mock(`#client/ui/InlineEditableSettingText.tsx`, () => ({
  InlineEditableSettingText: (props: {
    setting: unknown;
    readonly?: boolean;
    fallbackText?: string;
    placeholder: string;
    editRequest?: number;
    renderDisplay?: (value: string) => ReactNode;
    onSaveValue?: (value: string | null) => void;
  }) => {
    mocks.inlineTextLastPropsBySetting.set(props.setting, props);
    const value = props.fallbackText ?? ``;
    const hasValue = value.length > 0;
    return (
      <div
        data-testid={
          props.setting === hanziWordMeaningHintCaptionSetting
            ? `inline-caption-text`
            : `inline-hint-text`
        }
        data-readonly={String(props.readonly ?? false)}
        data-edit-request={String(props.editRequest ?? 0)}
      >
        {hasValue ? (props.renderDisplay?.(value) ?? value) : props.placeholder}
      </div>
    );
  },
}));

vi.mock(`#client/ui/InlineEditableSettingImage.tsx`, () => ({
  InlineEditableSettingImage: (
    props: { readonly?: boolean } & Record<string, unknown>,
  ) => {
    mocks.inlineImageLastProps = props;
    return (
      <div
        data-testid="inline-hint-image"
        data-readonly={String(props.readonly ?? false)}
      />
    );
  },
}));

vi.mock(`#client/ui/AiMeaningHintModal.tsx`, () => ({
  AiMeaningHintModal: (props: Record<string, unknown>) => {
    mocks.aiModalLastProps = props;
    return <div data-testid="ai-meaning-hint-modal" />;
  },
}));

vi.mock(`#client/ui/Pylymark.tsx`, () => ({
  Pylymark: ({
    source,
    highlightToken,
  }: {
    source: string;
    highlightToken?: string;
  }) => (
    <span data-testid="pylymark" data-highlight-token={highlightToken ?? ``}>
      {source}
    </span>
  ),
}));

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));

vi.mock(`#client/ui/ScopedVariables.tsx`, () => ({
  ScopedVariables: ({ children }: PropsWithChildren) => <>{children}</>,
}));

const hanzi = `记` as HanziCharacter;
const activeHanziWord = `记|ji4` as HanziWord;
const speechHanzi = `讠` as HanziCharacter;
const oneselfHanzi = `己` as HanziCharacter;

const components: MnemonicHanziComponent[] = [
  {
    hanzi: speechHanzi,
    strokeSpec: `0-1` as StrokeSpecString,
  },
  {
    hanzi: oneselfHanzi,
    strokeSpec: `2-4` as StrokeSpecString,
  },
];

const glossByHanzi = new Map<string, string>([
  [speechHanzi, `speech`],
  [oneselfHanzi, `oneself`],
]);

function mockEmptyUserSettings() {
  mocks.useUserSetting.mockImplementation(
    ({ setting }: { setting: unknown }) => {
      if (
        setting === hanziWordMeaningHintTextSetting ||
        setting === hanziWordMeaningHintImageSetting ||
        setting === hanziWordMeaningHintImagePromptSetting ||
        setting === hanziWordMeaningHintCaptionSetting
      ) {
        return {
          value: null,
          setValue: vi.fn(),
        };
      }
      return {
        value: null,
        setValue: vi.fn(),
      };
    },
  );
}

describe(`LibraryHanziCharacterMeaningContent`, () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.aiModalLastProps = undefined;
    mocks.inlineTextLastPropsBySetting.clear();
    mocks.inlineImageLastProps = undefined;
    mockEmptyUserSettings();
  });

  afterEach(() => {
    cleanup();
  });

  test(`renders only the active meaning hint without repeating the gloss or down-arrow emoji`, () => {
    mocks.useHanziWordMeaningHint.mockReturnValue({
      text: `When you remember something you'll hear it repeat in your head.`,
      hint: `When you remember something you'll hear it repeat in your head.`,
      explanation: undefined,
      hasText: true,
    });

    render(
      <LibraryHanziCharacterMeaningContent
        hanzi={hanzi}
        isEditMode={false}
        mnemonicDecompositionComponents={components}
        glossByHanzi={glossByHanzi}
        activeMeaning={{
          hanziWord: activeHanziWord,
          gloss: [`remember`, `record`],
        }}
        primaryMeaningGloss="remember"
      />,
    );

    expect(mocks.useHanziWordMeaningHint).toHaveBeenCalledWith(activeHanziWord);
    expect(screen.getByTestId(`meaning-breakdown`)).toHaveTextContent(
      `记:remember`,
    );
    expect(
      screen.getByText(
        `When you remember something you'll hear it repeat in your head.`,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(`⤵`)).not.toBeInTheDocument();
    expect(screen.queryByText(`record`)).not.toBeInTheDocument();
  });

  test(`renders both the hint line and the optional description paragraph separately`, () => {
    mocks.useHanziWordMeaningHint.mockReturnValue({
      text: `Words spoken to oneself.\n\nSpeech beside oneself suggests keeping an internal note.`,
      hint: `Words spoken to oneself.`,
      explanation: `Speech beside oneself suggests keeping an internal note.`,
      hasText: true,
    });

    render(
      <LibraryHanziCharacterMeaningContent
        hanzi={hanzi}
        isEditMode={false}
        mnemonicDecompositionComponents={components}
        glossByHanzi={glossByHanzi}
        activeMeaning={{
          hanziWord: activeHanziWord,
          gloss: [`remember`],
        }}
        primaryMeaningGloss="remember"
      />,
    );

    const pylymarks = screen.getAllByTestId(`pylymark`);
    expect(pylymarks).toHaveLength(2);
    expect(pylymarks[0]).toHaveTextContent(`Words spoken to oneself.`);
    expect(pylymarks[0]).toHaveAttribute(`data-highlight-token`, `记`);
    expect(pylymarks[1]).toHaveTextContent(
      `Speech beside oneself suggests keeping an internal note.`,
    );
    expect(pylymarks[1]).toHaveAttribute(`data-highlight-token`, `记`);
  });

  test(`renders no hint or image footer band in readonly mode when active meaning is empty`, () => {
    mocks.useHanziWordMeaningHint.mockReturnValue({
      text: null,
      hint: undefined,
      explanation: undefined,
      hasText: false,
    });

    render(
      <LibraryHanziCharacterMeaningContent
        hanzi={hanzi}
        isEditMode={false}
        mnemonicDecompositionComponents={components}
        glossByHanzi={glossByHanzi}
        activeMeaning={{
          hanziWord: activeHanziWord,
          gloss: [`remember`],
        }}
        primaryMeaningGloss="remember"
      />,
    );

    expect(screen.getByTestId(`meaning-breakdown`)).toBeInTheDocument();
    expect(screen.queryByTestId(`inline-hint-text`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`inline-hint-image`)).not.toBeInTheDocument();
  });

  test(`shows Add hint, Add image, and Use AI in edit mode and passes decomposition components to AiMeaningHintModal`, () => {
    mocks.useHanziWordMeaningHint.mockReturnValue({
      text: null,
      hint: undefined,
      explanation: undefined,
      hasText: false,
    });

    render(
      <LibraryHanziCharacterMeaningContent
        hanzi={hanzi}
        isEditMode={true}
        mnemonicDecompositionComponents={components}
        glossByHanzi={glossByHanzi}
        activeMeaning={{
          hanziWord: activeHanziWord,
          gloss: [`remember`, `note down`],
        }}
        primaryMeaningGloss="remember"
      />,
    );

    expect(screen.queryByTestId(`inline-hint-text`)).not.toBeInTheDocument();
    expect(screen.queryByTestId(`inline-hint-image`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(`Add hint`));
    expect(screen.getByTestId(`inline-hint-text`)).toHaveAttribute(
      `data-edit-request`,
      `1`,
    );
    expect(screen.queryByText(`Add hint`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(`Add image`));
    expect(screen.getByTestId(`inline-hint-image`)).toBeInTheDocument();
    expect(screen.queryByText(`Add image`)).not.toBeInTheDocument();

    fireEvent.click(screen.getByText(`Use AI`));
    expect(screen.getByTestId(`ai-meaning-hint-modal`)).toBeInTheDocument();
    expect(mocks.aiModalLastProps).toMatchObject({
      hanzi,
      meaning: {
        hanziWord: activeHanziWord,
        glosses: [`remember`, `note down`],
      },
      components: [
        { hanzi: speechHanzi, label: undefined, meaning: `speech` },
        { hanzi: oneselfHanzi, label: undefined, meaning: `oneself` },
      ],
    });
  });
});
