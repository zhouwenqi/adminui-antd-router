import { createContext, useContext } from "react";
import { createLayoutRouterContext, type MenuData, type UserInfo } from "@adminui-dev/layout";
import type { AuthStore } from "../auth/store";
import { useAuth } from "../auth/useAuth";
import type { MenuMap, MenuRouteObject, PermissionChecker } from "../types";
import { getAuthorizedMenus } from "../router/menus";
import {normalizeMenuPath} from "../router/path";

export interface AntdRouterContextValue {
  menuMap: MenuMap;
  routes: readonly MenuRouteObject[];
  authStore: AuthStore<any>;
}

export const AntdRouterContext = createContext<AntdRouterContextValue | null>(null);
export const LayoutRouterContext = createLayoutRouterContext();

const EMPTY_AUTH_STATE = { user: null, status: "idle" as const, error: null };
const EMPTY_AUTH_STORE: AuthStore<any> = {
  getSnapshot: () => EMPTY_AUTH_STATE,
  getUser: () => null,
  subscribe: () => () => undefined,
  fetchUser: async () => null,
  refreshUser: async () => null,
  setUser: () => undefined,
  clear: () => undefined,
  reset: () => undefined,
};

/** Get the permission-filtered menu for a route marked with handle["antdLayout"]. */
export function useAntdRouter<User extends UserInfo = UserInfo>(
  menuRootPath: string,
  user?: User | null,
  checker?: PermissionChecker<User>,
): { menuData: MenuData | undefined } {
  const value = useContext(AntdRouterContext);
  const authState = useAuth<User>(value?.authStore ?? EMPTY_AUTH_STORE);
  if (!value) {
    throw new Error("useAntdRouter must be used inside <AntdRouterProvider />.");
  }

  const effectiveUser = user === undefined ? authState.user : user;
  const path = normalizeMenuPath(menuRootPath);
  const menuData = getAuthorizedMenus(value.routes, path, effectiveUser, checker);

  return { menuData };
}

export const onMatchMenu=(path?:string):MenuData | undefined =>{
  if(!path){
    path = "/"
  }
  const menuData = useAntdRouter(path).menuData
  return menuData
}

