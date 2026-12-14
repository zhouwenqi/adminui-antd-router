import { useContext, useMemo } from "react";
import type { UserInfo } from "@adminui-dev/layout";
import { useAuth } from "../auth/useAuth";
import {
  hasAllPermissions as checkAllPermissions,
  hasAnyPermission as checkAnyPermission,
  hasPermission as checkPermission,
} from "../auth/permissions";
import type { PermissionUser } from "../auth/permissions";
import { AntdRouterContext } from "./useAntdRouter";

export interface PermissionMethods<User extends UserInfo = PermissionUser> {
  user: User | null;
  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: readonly string[]) => boolean;
  hasAllPermissions: (permissions: readonly string[]) => boolean;
}

export function usePermission<User extends UserInfo = PermissionUser>(): PermissionMethods<User> {
  const routerContext = useContext(AntdRouterContext);

  if (!routerContext) {
    throw new Error("usePermission must be used inside <AntdRouterProvider />.");
  }

  const { user } = useAuth<User>(routerContext.authStore);

  return useMemo(
    () => ({
      user,
      hasPermission: (permission: string) =>
        checkPermission(user, permission),
      hasAnyPermission: (permissions: readonly string[]) =>
        checkAnyPermission(user, permissions),
      hasAllPermissions: (permissions: readonly string[]) =>
        checkAllPermissions(user, permissions),
    }),
    [user],
  );
}