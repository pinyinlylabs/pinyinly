import type { IconRegistry } from "#client/ui/iconRegistry.js";
import { format } from "@pinyinly/lib/jsonfmt";
import * as matchers from "@testing-library/jest-dom/matchers";
import * as fs from "@pinyinly/lib/fs";
import type { Component, PropsWithChildren } from "react";
import { createContext, createElement, Fragment } from "react";
import { View } from "react-native-web";
import { expect, vi } from "vitest";
import isEqual from "lodash/isEqual";
import path from "node:path";
import { invariant } from "@pinyinly/lib/invariant";

expect.extend(matchers);

expect.extend({
  async toMatchJsonFileSnapshot(receivedObj: unknown, filePath: string) {
    if (typeof receivedObj !== `object` || receivedObj == null) {
      return {
        pass: false,
        message: () =>
          `toMatchJsonFileSnapshot expected an object or array, but received ${typeof receivedObj}`,
      };
    }

    // Deep clone to remove any non-serializable properties. (e.g. `{ "foo":
    // undefined }` -> `{}`)
    receivedObj = JSON.parse(JSON.stringify(receivedObj));

    let expectedObj: symbol | object = Symbol(`no existing snapshot`);

    try {
      expectedObj = JSON.parse(
        await fs.readFile(filePath, { encoding: `utf-8` }),
      ) as object;
    } catch (err: unknown) {
      if (
        !(
          typeof err === `object` &&
          err !== null &&
          (err as { code?: string }).code === `ENOENT`
        ) &&
        !(err instanceof SyntaxError)
      ) {
        throw err;
      }
    }

    if (!isEqual(receivedObj, expectedObj)) {
      // The passed in `filePath` is relative to the test file, so we need to
      // resolve it to an absolute path, so that jsonfmt can find a suitable
      // rule for it.
      const testPath = expect.getState().testPath;
      invariant(testPath != null, `expect.getState().testPath is null`);
      const absFilePath = path.resolve(path.dirname(testPath), filePath);

      const received = await format(absFilePath, JSON.stringify(receivedObj));
      await expect(received, `File: ${absFilePath}`).toMatchFileSnapshot(
        filePath,
      );
    }

    return {
      pass: true,
      message: () => `expected JSON to match file snapshot at "${filePath}"`,
    };
  },
});

// Mock expo-audio to avoid pulling in native modules, avoids:
//
// ```
// TypeError: Cannot read properties of undefined (reading 'NativeModule')
//  ❯ ../../node_modules/expo-modules-core/src/NativeModule.ts:8:32
//       6| ensureNativeModulesAreInstalled();
//       7|
//       8| export default globalThis.expo.NativeModule as typeof NativeModule;
//        |                                ^
//       9|
//  ❯ ../../node_modules/expo-modules-core/src/index.ts:7:1
// ```
vi.mock(`expo-audio`, () => {
  return {};
});

vi.mock(`expo`, () => {
  class NativeModule {}

  return {
    NativeModule,
    isRunningInExpoGo: () => false,
    registerWebModule: () => null,
    requireNativeModule: () => ({}),
    requireOptionalNativeModule: () => ({}),
  };
});

vi.mock(`expo-crypto`, async () => {
  const nodeCrypto = await import(`node:crypto`);

  function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
    return bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
  }

  return {
    CryptoDigestAlgorithm: {
      SHA1: `SHA1`,
      SHA256: `SHA256`,
      SHA384: `SHA384`,
      SHA512: `SHA512`,
    },
    async digest(algorithm: string, data: string | ArrayBuffer) {
      const hash = nodeCrypto.createHash(algorithm.toLowerCase());
      hash.update(typeof data === `string` ? data : Buffer.from(data));
      return toArrayBuffer(hash.digest());
    },
    async digestStringAsync(algorithm: string, data: string) {
      const hash = nodeCrypto.createHash(algorithm.toLowerCase());
      hash.update(data);
      return hash.digest(`hex`);
    },
    getRandomValues<T extends ArrayBufferView>(array: T) {
      return nodeCrypto.randomFillSync(array as unknown as Uint8Array);
    },
    randomUUID: () => nodeCrypto.randomUUID(),
  };
});

vi.mock(`expo-updates`, () => {
  return {
    updateId: null,
    isEmbeddedLaunch: false,
    manifest: {},
  };
});

// Mock react-native to use react-native-web otherwise Node will try to import
// Flow type files and fail.
vi.mock(`react-native`, async () => {
  return {
    ...(await vi.importActual(`react-native-web`)),
  };
});

// Mock rive-react-native to avoid pulling in native modules.
vi.mock(`rive-react-native`, () => {
  return {};
});

vi.mock(`expo-haptics`, () => {
  return {};
});

vi.mock(`expo-image`, () => {
  return {
    // SyntaxError: The requested module 'expo-image' does not provide an export
    // named 'Image'
    Image: () => null,
  };
});

vi.mock(import(`#client/ui/iconRegistry.ts`), () => {
  return {
    iconRegistry: {} as IconRegistry,
    iconNames: [],
  };
});

vi.mock(`expo-router`, () => {
  return {
    // SyntaxError: Unexpected token '<'
    //  ❯ Object.<anonymous> ../../node_modules/expo-router/src/layouts/Stack.tsx:1:1
    Link: ({ children }: { children: React.ReactNode }) =>
      createElement(Fragment, null, children),
  };
});

vi.mock(`react-native-svg`, () => {
  return {
    // SyntaxError: Unexpected token 'typeof'
    G: () => null,
    Path: () => null,
    Svg: () => null,
  };
});

vi.mock(`react-native-screens`, () => {
  return {
    FullWindowOverlay: ({ children }: PropsWithChildren) =>
      createElement(Fragment, null, children),
  };
});

vi.mock(`react-native-reanimated`, () => {
  return {
    useSharedValue: () => null,
    useAnimatedStyle: () => ({}),
    withDelay: null,
    withSpring: null,
    withTiming: null,
    Easing: null,
    Extrapolation: null,
    interpolate: null,
    interpolateColor: null,
    FadeIn: {
      duration: () => ({
        reduceMotion: () => ({}),
      }),
      reduceMotion: () => ({}),
    },
    ReduceMotion: {
      System: `system`,
    },
    default: {
      createAnimatedComponent: (x: Component) => x,
      View,
    },
  };
});

vi.mock(`react-native-safe-area-context`, () => {
  return {
    SafeAreaInsetsContext: createContext<{
      top: number;
      right: number;
      bottom: number;
      left: number;
    } | null>(null),
    SafeAreaProvider: ({ children }: PropsWithChildren) =>
      createElement(Fragment, null, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

vi.mock(`expo-image-picker`, () => {
  return {
    launchImageLibraryAsync: () => null,
    requestMediaLibraryPermissionsAsync: () => null,
  };
});

vi.mock(`uniwind`, () => {
  return {
    withUniwind: (x: Component) => x,
    useCSSVariable: (names: string | string[]) =>
      Array.isArray(names) ? names.map(() => `#000000`) : `#000000`,
    useUniwind: () => ({ theme: `light` }),
    ScopedTheme: ({ children }: PropsWithChildren) =>
      createElement(Fragment, null, children),
    ScopedVariables: ({ children }: PropsWithChildren) =>
      createElement(Fragment, null, children),
  };
});

vi.mock(`@floating-ui/react-native`, () => {
  return {
    useFloating: () => ({
      refs: {
        setReference: vi.fn(),
        setFloating: vi.fn(),
      },
      floatingStyles: {},
      update: vi.fn(),
    }),
    flip: vi.fn(() => ({})),
    shift: vi.fn(() => ({})),
    offset: vi.fn(() => ({})),
  };
});

// Avoid pulling in expo-sqlite, as it crashes vitest.
vi.mock(
  `../src/client/ui/replicacheOptions.ts`,
  (): typeof import("../src/client/ui/replicacheOptions.ts") => ({
    kvStore: {
      create: vi.fn(),
      drop: vi.fn(),
    },
  }),
);

// Setup localStorage global.
{
  const localStorageMock: Storage = (() => {
    let store: Record<string, string> = {};

    return {
      getItem: (key: string): string | null => store[key] ?? null,
      setItem: (key: string, value: string): void => {
        store[key] = value;
      },
      removeItem: (key: string): void => {
        delete store[key];
      },
      clear: (): void => {
        store = {};
      },
      key: (_index: number): string | null => {
        throw new Error(`Not implemented`);
      },
      get length() {
        return Object.keys(store).length;
      },
    };
  })();

  vi.stubGlobal(`localStorage`, localStorageMock);
}
