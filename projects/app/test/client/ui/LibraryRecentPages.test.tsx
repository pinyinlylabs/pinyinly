// @vitest-environment happy-dom

import { DbProvider } from "#client/ui/DbProvider.tsx";
import { LibraryRecentPages } from "#client/ui/LibraryRecentPages.tsx";
import { RizzleProvider } from "#client/ui/RizzleProvider.tsx";
import { TrpcProvider } from "#client/ui/TrpcProvider.tsx";
import { useNewQueryClient } from "#client/ui/hooks/useNewQueryClient.ts";
import { useRecordLibraryPageView } from "#client/ui/hooks/useRecordLibraryPageView.ts";
import type { HanziText } from "#data/model.ts";
import type { Rizzle } from "#data/rizzleSchema.ts";
import { libraryPageViewSetting } from "#data/userSettings.ts";
import { testWithRizzle } from "#test/util/rizzleHelpers.ts";
import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, waitFor } from "@testing-library/react";
import type { PropsWithChildren } from "react";
import { PortalProvider } from "react-native-teleport";
import { afterEach, expect, vi } from "vitest";

vi.mock(`#client/ui/Icon.tsx`, () => ({
  Icon: ({ icon }: { icon: string }) => <span data-icon={icon} />,
}));
vi.mock(`expo-router`, () => ({
  Link: ({ children, href }: PropsWithChildren<{ href: string }>) => (
    <a href={href}>{children}</a>
  ),
}));

const test = testWithRizzle;

afterEach(() => {
  cleanup();
});

function providers(rizzle: Rizzle) {
  return function Wrapper({ children }: PropsWithChildren) {
    const queryClient = useNewQueryClient();
    return (
      <TrpcProvider
        queryClient={queryClient}
        getServerSessionId={async () => null}
      >
        <QueryClientProvider client={queryClient}>
          <RizzleProvider.Context.Provider value={rizzle}>
            <DbProvider>
              <PortalProvider>{children}</PortalProvider>
            </DbProvider>
          </RizzleProvider.Context.Provider>
        </QueryClientProvider>
      </TrpcProvider>
    );
  };
}

function RecordPageViewHarness({ hanzi }: { hanzi: HanziText }) {
  useRecordLibraryPageView(hanzi);
  return null;
}

test(`renders empty state when no library pages have been viewed`, async ({
  rizzle,
}) => {
  const rendered = render(<LibraryRecentPages />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(rendered.getByText(`Recently viewed`)).toBeTruthy();
    expect(
      rendered.getByText(
        `Characters and words you view in the Library will appear here.`,
      ),
    ).toBeTruthy();
  });
});

test(`orders recently viewed pages newest-first, deduplicates repeated views, and links to library pages`, async ({
  rizzle,
}) => {
  const key = libraryPageViewSetting.entity.marshalKey({});
  for (const [index, [hanzi, createdAt]] of (
    [
      [`好`, new Date(2026, 9, 1, 9)],
      [`你好`, new Date(2026, 9, 2, 9)],
      [`好`, new Date(2026, 9, 3, 9)],
    ] as const
  ).entries()) {
    await rizzle.mutate.setSetting({
      key,
      value: libraryPageViewSetting.encodeStoredValue(
        {},
        { hanzi: hanzi as HanziText },
      ),
      historyId: `view-${index}`,
      now: createdAt,
    });
  }

  const rendered = render(<LibraryRecentPages />, {
    wrapper: providers(rizzle),
  });

  await waitFor(() => {
    expect(rendered.getByText(`好`)).toBeTruthy();
    expect(rendered.getByText(`你好`)).toBeTruthy();
    expect(rendered.getByText(`hǎo`)).toBeTruthy();
    expect(rendered.getByText(`nǐ hǎo`)).toBeTruthy();
  });

  const links = rendered.container.querySelectorAll(`a`);
  expect(links).toHaveLength(2);
  expect(links[0]?.getAttribute(`href`)).toBe(`/library/%E5%A5%BD`);
  expect(links[1]?.getAttribute(`href`)).toBe(`/library/%E4%BD%A0%E5%A5%BD`);
});

test(`useRecordLibraryPageView records new views and skips consecutive duplicates`, async ({
  rizzle,
}) => {
  const key = libraryPageViewSetting.entity.marshalKey({});
  const wrapper = providers(rizzle);

  const rendered = render(<RecordPageViewHarness hanzi={`好` as HanziText} />, {
    wrapper,
  });

  await waitFor(async () => {
    const history = await rizzle.replicache.query(async (tx) =>
      rizzle.query.settingHistory.byKey(tx, key).toArray(),
    );
    expect(history).toHaveLength(1);
    expect(history[0]?.[1].value).toEqual({ h: `好` });
  });

  // Remounting with the same top-of-history hanzi should not create a duplicate.
  rendered.unmount();
  const remounted = render(
    <RecordPageViewHarness hanzi={`好` as HanziText} />,
    { wrapper },
  );

  // Give effects a tick to settle and confirm no duplicate was added.
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 25);
  });
  const afterRemount = await rizzle.replicache.query(async (tx) =>
    rizzle.query.settingHistory.byKey(tx, key).toArray(),
  );
  expect(afterRemount).toHaveLength(1);

  remounted.rerender(<RecordPageViewHarness hanzi={`你好` as HanziText} />);

  await waitFor(async () => {
    const history = await rizzle.replicache.query(async (tx) =>
      rizzle.query.settingHistory.byKey(tx, key).toArray(),
    );
    expect(history).toHaveLength(2);
  });
});

test(`useRecordLibraryPageView serializes concurrent mounts to avoid duplicate entries`, async ({
  rizzle,
}) => {
  const key = libraryPageViewSetting.entity.marshalKey({});
  const wrapper = providers(rizzle);

  render(
    <>
      <RecordPageViewHarness hanzi={`好` as HanziText} />
      <RecordPageViewHarness hanzi={`好` as HanziText} />
    </>,
    { wrapper },
  );

  await waitFor(async () => {
    const history = await rizzle.replicache.query(async (tx) =>
      rizzle.query.settingHistory.byKey(tx, key).toArray(),
    );
    expect(history).toHaveLength(1);
  });

  await new Promise<void>((resolve) => {
    setTimeout(resolve, 25);
  });

  const history = await rizzle.replicache.query(async (tx) =>
    rizzle.query.settingHistory.byKey(tx, key).toArray(),
  );
  expect(history).toHaveLength(1);
});
