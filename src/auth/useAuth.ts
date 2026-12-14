import { useSyncExternalStore } from "react";
import type { UserInfo } from "@adminui-dev/layout";
import type { AuthState, AuthStore } from "./store";

/** Subscribe a React component to an AuthStore instance. */
export function useAuth<User extends UserInfo = UserInfo>(
  authStore: AuthStore<User>,
): AuthState<User> {
  return useSyncExternalStore(
    authStore.subscribe,
    authStore.getSnapshot,
    authStore.getSnapshot,
  );
}
