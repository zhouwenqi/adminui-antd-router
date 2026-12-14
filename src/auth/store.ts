import type { UserInfo } from "@adminui-dev/layout";

export type AuthStatus =
  | "idle"
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

export interface AuthState<User extends UserInfo = UserInfo> {
  user: User | null;
  status: AuthStatus;
  error: unknown | null;
}

export interface AuthStoreOptions<User extends UserInfo = UserInfo> {
  /** Fetch the current user. Return null when the session is not authenticated. */
  getUser: (request?: Request) => User | null | Promise<User | null>;
}

export interface FetchUserOptions {
  /** Bypass a completed cache entry and request the current user again. */
  force?: boolean;
}

export interface AuthStore<User extends UserInfo = UserInfo> {
  getSnapshot: () => AuthState<User>;
  getUser: () => User | null;
  subscribe: (listener: () => void) => () => void;
  fetchUser: (request?: Request, options?: FetchUserOptions) => Promise<User | null>;
  refreshUser: (request?: Request) => Promise<User | null>;
  setUser: (user: User) => void;
  clear: () => void;
  reset: () => void;
}

/**
 * Creates an app-scoped user cache shared by router middleware and React components.
 * Successful and unauthenticated results are cached until setUser/clear/reset or refreshUser.
 * Concurrent requests share one Promise. Failed requests are not cached and can be retried.
 */
export function createAuthStore<User extends UserInfo = UserInfo>(
  options: AuthStoreOptions<User>,
): AuthStore<User> {
  let state: AuthState<User> = {
    user: null,
    status: "idle",
    error: null,
  };

  let inFlight: Promise<User | null> | null = null;
  let requestVersion = 0;
  const listeners = new Set<() => void>();

  const publish = (next: AuthState<User>) => {
    state = next;
    listeners.forEach((listener) => listener());
  };

  const invalidatePendingRequest = () => {
    requestVersion += 1;
    inFlight = null;
  };

  const fetchUser: AuthStore<User>["fetchUser"] = (request, fetchOptions) => {
    const force = fetchOptions?.force ?? false;

    if (!force && (state.status === "authenticated" || state.status === "unauthenticated")) {
      return Promise.resolve(state.user);
    }

    // Even a forced refresh joins an existing request rather than creating a race.
    if (inFlight) return inFlight;

    const currentVersion = requestVersion;

    let promise: Promise<User | null>;
    promise = Promise.resolve()
      .then(() => options.getUser(request))
      .then((user) => {
        if (currentVersion !== requestVersion) return state.user;

        publish({
          user,
          status: user ? "authenticated" : "unauthenticated",
          error: null,
        });
        return user;
      })
      .catch((error: unknown) => {
        if (currentVersion === requestVersion) {
          // A network/server error is not proof that the session has expired.
          publish({ user: state.user, status: "error", error });
        }
        throw error;
      })
      .finally(() => {
        if (currentVersion === requestVersion && inFlight === promise) {
          inFlight = null;
        }
      });

    // Set the in-flight request before notifying subscribers to prevent re-entrant duplicates.
    inFlight = promise;
    publish({ user: state.user, status: "loading", error: null });
    return promise;
  };

  return {
    getSnapshot: () => state,
    getUser: () => state.user,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    fetchUser,
    refreshUser(request) {
      return fetchUser(request, { force: true });
    },
    setUser(user) {
      invalidatePendingRequest();
      publish({ user, status: "authenticated", error: null });
    },
    clear() {
      invalidatePendingRequest();
      publish({ user: null, status: "unauthenticated", error: null });
    },
    reset() {
      invalidatePendingRequest();
      publish({ user: null, status: "idle", error: null });
    },
  };
}
