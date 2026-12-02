import { useTRPC } from "@/client/trpc";
import type { RizzleEntityOutput } from "@/util/rizzle";
import { r } from "@/util/rizzle";
import { invariant } from "@pinyinly/lib/invariant";
import { nanoid } from "@/util/nanoid";
import {
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { DeepReadonly } from "ts-essentials";
import { z } from "zod";
import { deviceStoreGet } from "./deviceStore";
import { useDeviceStore } from "./ui/hooks/useDeviceStore";

/**
 * Represents a session on the client, either anonymous or authenticated.
 */
const deviceSessionSchema = z.object({
  /**
   * This should be unique across all sessions.
   */
  replicacheDbName: z.string(),
  lastActive: z.date().optional(),
  /**
   * Server session ID. If null, the client session is anonymous.
   */
  serverSessionId: z.string().optional(),
  userId: z.string().optional(),
  userName: z.string().nullish(),
  /**
   * Authentication method used for this session.
   * Undefined for anonymous sessions.
   */
  authMethod: z.enum([`apple`, `passkey`]).optional(),
});

type DeviceSession = z.infer<typeof deviceSessionSchema>;

const authStateSetting = r.entity(`authState`, {
  deviceSessions: r
    .custom(z.array(deviceSessionSchema).min(1), z.array(deviceSessionSchema))
    .alias(`clientSessions`),
});

export type AuthState2 = RizzleEntityOutput<typeof authStateSetting>;

export type UseAuth2Data = DeepReadonly<{
  activeDeviceSession: DeviceSession;
  allDeviceSessions: DeviceSession[];
}>;

type AuthApi = {
  // `null` while loading
  data: UseAuth2Data | null;
  logInWithApple: (identityToken: string) => Promise<void>;
  /**
   * This is useful for local development on a phone when you can't use OAuth2
   * sign-in providers because the URL doesn't match.
   */
  logInWithServerSessionId: (
    serverSessionId: string,
    authMethod?: `apple` | `passkey`,
  ) => void;
  logInToExistingDeviceSession: (
    predicate: (deviceSession: DeviceSession) => boolean,
  ) => boolean;
  createLocalProfile: (displayName: string) => void;
  createGuestProfile: () => void;
  setDeviceSessionUserName: (opts: {
    dbName: string;
    userName: string | null;
  }) => void;
  signUpWithPasskey: (opts: {
    displayName?: string;
    reuseCurrentDeviceSession?: boolean;
  }) => Promise<void>;
  logInWithPasskey: () => Promise<void>;
  signOut: () => void;
  removeActiveDeviceSession: () => Promise<void>;
};

export function useAuth(): AuthApi {
  // Step 1. Try to read the current version of the auth state from local storage.
  const authState = useDeviceStore(authStateSetting);
  const trpc = useTRPC();

  const { mutateAsync: createPasskeyAccountMutate } = useMutation(
    trpc.auth.createPasskeyAccount.mutationOptions(),
  );
  const { mutateAsync: startAddPasskeyMutate } = useMutation(
    trpc.auth.startAddPasskey.mutationOptions(),
  );
  const { mutateAsync: completeAddPasskeyMutate } = useMutation(
    trpc.auth.completeAddPasskey.mutationOptions(),
  );
  const { mutateAsync: startPasskeyAuthenticationMutate } = useMutation(
    trpc.auth.startPasskeyAuthentication.mutationOptions(),
  );
  const { mutateAsync: completePasskeyAuthenticationMutate } = useMutation(
    trpc.auth.completePasskeyAuthentication.mutationOptions(),
  );
  const { mutateAsync: signInWithAppleMutate } = useMutation(
    trpc.auth.signInWithApple.mutationOptions(),
  );

  // Helps ensure data is only migrated once to avoid race conditions.
  const [initComplete, setInitComplete] = useState(false);

  const doInitFirstSession =
    !authState.isLoading && authState.value == null && !initComplete;
  useEffect(() => {
    if (doInitFirstSession) {
      // Create a new anonymous session.
      authState.setValue({
        deviceSessions: [
          {
            // Putting the date in the DB name makes it easier to debug.
            replicacheDbName: `hao-${new Date().toISOString()}`,
          },
        ],
      });

      // oxlint-disable-next-line react/set-state-in-effect
      setInitComplete(true);
    }
  }, [doInitFirstSession, authState]);

  const data = useMemo((): UseAuth2Data | null => {
    if (authState.isLoading) {
      return null;
    }

    if (authState.value === null) {
      // This should only happen in the app initialization phase when there's no
      // data in the device store.
      //
      // The useEffect above should create a new session immediately.
      return null;
    }

    const activeDeviceSession = authState.value.deviceSessions[0];
    invariant(
      activeDeviceSession != null,
      `expected at least one device session`,
    );
    const allDeviceSessions = authState.value.deviceSessions;
    return {
      activeDeviceSession,
      allDeviceSessions,
    };
  }, [authState.isLoading, authState.value]);

  const logInWithPasskey = async () => {
    const { options: optionsJSON, cookie } =
      await startPasskeyAuthenticationMutate();

    const res = await startAuthentication({
      optionsJSON: optionsJSON as PublicKeyCredentialRequestOptionsJSON,
    });

    const res2 = await completePasskeyAuthenticationMutate({
      response: res,
      cookie,
    });

    await activatePasskeySession(res2);
  };

  async function activatePasskeySession(
    {
      session,
      user,
    }: {
      session: { id: string };
      user: { id: string; name: string | null };
    },
    deviceSessionToReuse?: DeviceSession,
  ) {
    invariant(data != null, `expected auth state to be initialized`);

    const existing = data.allDeviceSessions.find((s) => s.userId === user.id);
    const newSession: DeviceSession = {
      ...(existing ?? deviceSessionToReuse ?? makeDeviceSession()),
      serverSessionId: session.id,
      authMethod: `passkey`,
      userId: user.id,
      userName: user.name,
    };
    await authState.setValueAsync({
      deviceSessions: [
        newSession,
        ...data.allDeviceSessions.filter(
          (s) => s.replicacheDbName !== newSession.replicacheDbName,
        ),
      ],
    });
  }

  const signUpWithPasskey = async ({
    displayName,
    reuseCurrentDeviceSession = false,
  }: {
    displayName?: string;
    reuseCurrentDeviceSession?: boolean;
  }) => {
    invariant(data != null, `expected auth state to be initialized`);
    const activeDeviceSession = data.activeDeviceSession;
    const deviceSessionToReuse =
      reuseCurrentDeviceSession &&
      activeDeviceSession.userId == null &&
      activeDeviceSession.serverSessionId == null
        ? activeDeviceSession
        : undefined;
    const account = await createPasskeyAccountMutate(
      displayName == null ? {} : { displayName },
    );
    await activatePasskeySession(account, deviceSessionToReuse);

    const { options: optionsJSON, cookie } = await startAddPasskeyMutate();

    const res = await startRegistration({
      optionsJSON: optionsJSON as PublicKeyCredentialCreationOptionsJSON,
    });

    await completeAddPasskeyMutate({
      response: res as Parameters<
        typeof completeAddPasskeyMutate
      >[0][`response`],
      cookie,
    });
  };

  const logInWithApple = useCallback(
    async (identityToken: string) => {
      invariant(data != null, `expected auth state to be initialized`);

      const { session, user } = await signInWithAppleMutate({
        identityToken,
      });
      // Activate an existing session if one exists with a matching session ID.
      const existingSession = data.allDeviceSessions.find(
        (s) => s.serverSessionId === session.id,
      );
      const newSession: DeviceSession =
        existingSession ??
        makeDeviceSession({
          serverSessionId: session.id,
          authMethod: `apple`,
          userId: user.id,
          userName: user.name,
        });
      const newState: AuthState2 = {
        deviceSessions: [
          newSession,
          ...data.allDeviceSessions.filter(
            (s) => s.replicacheDbName !== newSession.replicacheDbName,
          ),
        ],
      };
      authState.setValue(newState);
    },
    [authState, data, signInWithAppleMutate],
  );

  const logInToExistingDeviceSession = useCallback<
    AuthApi[`logInToExistingDeviceSession`]
  >(
    (predicate) => {
      invariant(data != null, `expected auth state to be initialized`);

      // Activate an existing session if one exists matching the predicate.
      const existingSession = data.allDeviceSessions.find((x) => predicate(x));
      if (existingSession == null) {
        return false;
      }

      authState.setValue({
        deviceSessions: [
          existingSession,
          ...data.allDeviceSessions.filter(
            (s) => s.replicacheDbName !== existingSession.replicacheDbName,
          ),
        ],
      });

      return true;
    },
    [authState, data],
  );

  const createLocalProfile = useCallback(
    (displayName: string) => {
      invariant(data != null, `expected auth state to be initialized`);

      const userName = displayName.trim();
      invariant(userName.length > 0, `expected a non-empty profile name`);

      authState.setValue({
        deviceSessions: [
          makeDeviceSession({ userName }),
          ...data.allDeviceSessions,
        ],
      });
    },
    [authState, data],
  );

  const createGuestProfile = useCallback(() => {
    invariant(data != null, `expected auth state to be initialized`);

    const existingNames = new Set(
      data.allDeviceSessions.map((session) => session.userName),
    );
    let userName = `Guest`;
    for (let suffix = 2; existingNames.has(userName); suffix += 1) {
      userName = `Guest ${suffix}`;
    }

    authState.setValue({
      deviceSessions: [
        makeDeviceSession({ userName }),
        ...data.allDeviceSessions,
      ],
    });
  }, [authState, data]);

  const logInWithServerSessionId = useCallback<
    AuthApi[`logInWithServerSessionId`]
  >(
    (serverSessionId: string, authMethod?: `apple` | `passkey`) => {
      invariant(data != null, `expected auth state to be initialized`);

      // Try activating an existing session first.
      const usedExisting = logInToExistingDeviceSession(
        (s) => s.serverSessionId === serverSessionId,
      );
      if (usedExisting) {
        return;
      }

      const newSession = makeDeviceSession({ serverSessionId, authMethod });
      authState.setValue({
        deviceSessions: [newSession, ...data.allDeviceSessions],
      });
    },
    [authState, data, logInToExistingDeviceSession],
  );

  const signOut = useCallback(() => {
    invariant(data != null, `expected auth state to be initialized`);

    // Find and use an existing "logged out" session if one exists (even if it's
    // the same one).
    const existingSession = data.allDeviceSessions.find(
      (s) => s.serverSessionId == null,
    );
    const newSession: DeviceSession = existingSession ?? makeDeviceSession();

    authState.setValue({
      deviceSessions: [
        newSession,
        ...data.allDeviceSessions.filter(
          (s) => s.replicacheDbName !== newSession.replicacheDbName,
        ),
      ],
    });
  }, [authState, data]);

  const removeActiveDeviceSession = useCallback(async () => {
    invariant(data != null, `expected auth state to be initialized`);

    const remainingSessions = data.allDeviceSessions.filter(
      (session) =>
        session.replicacheDbName !== data.activeDeviceSession.replicacheDbName,
    );
    await authState.setValueAsync({
      deviceSessions:
        remainingSessions.length > 0
          ? remainingSessions
          : [makeDeviceSession()],
    });
  }, [authState, data]);

  const setAuthStateValue = authState.setValue;
  const setDeviceSessionUserName = useCallback<
    AuthApi[`setDeviceSessionUserName`]
  >(
    (opts) => {
      setAuthStateValue((prevValue) => {
        if (prevValue) {
          // Find the session matching the current session's dbName
          const sessionIndex = prevValue.deviceSessions.findIndex(
            (session) => session.replicacheDbName === opts.dbName,
          );

          // Only update if we found the session and the value actually changed
          if (sessionIndex !== -1) {
            const currentSessionUserName =
              prevValue.deviceSessions[sessionIndex]?.userName;

            if (currentSessionUserName !== opts.userName) {
              const updatedSessions = prevValue.deviceSessions.map(
                (session, index) =>
                  index === sessionIndex
                    ? { ...session, userName: opts.userName }
                    : session,
              );

              return { ...prevValue, deviceSessions: updatedSessions };
            }
          }
        }

        return prevValue;
      });
    },
    [setAuthStateValue],
  );

  return {
    data,
    logInWithApple: logInWithApple,
    logInToExistingDeviceSession: logInToExistingDeviceSession,
    logInWithServerSessionId: logInWithServerSessionId,
    createLocalProfile,
    createGuestProfile,
    setDeviceSessionUserName,
    signUpWithPasskey,
    logInWithPasskey,
    signOut,
    removeActiveDeviceSession,
  };
}

function makeDeviceSession(
  opts?: Pick<
    DeviceSession,
    `serverSessionId` | `authMethod` | `userId` | `userName`
  >,
): DeviceSession {
  return {
    ...opts,
    replicacheDbName: `hao-${new Date().toISOString()}-${nanoid()}`,
  };
}

export async function getServerSessionId(): Promise<string | null> {
  const data = await deviceStoreGet(authStateSetting);
  if (data == null) {
    return null;
  }
  return data.deviceSessions[0]?.serverSessionId ?? null;
}
