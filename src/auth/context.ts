import { createContext, type RouterContextProvider } from "react-router";
import type { UserInfo } from "@adminui-dev/layout";

/** User data shared by auth/permission middleware and route loaders/actions. */
export const userContext = createContext<UserInfo | null>(null);

export function getUserFromContext<User extends UserInfo = UserInfo>(
  context: RouterContextProvider,
): User | null {
  return context.get(userContext) as User | null;
}
