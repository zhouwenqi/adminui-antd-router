import type { UserInfo } from "@adminui-dev/layout";

export type PermissionUser = UserInfo & {
  permissions?: readonly string[];
};

function getUserPermissions(user: UserInfo | null | undefined): readonly string[] {
  if (!user || typeof user !== "object") return [];

  const permissions = (user as UserInfo & { permissions?: unknown }).permissions;

  return Array.isArray(permissions)
    ? permissions.filter(
        (permission): permission is string => typeof permission === "string",
      )
    : [];
}

/** Whether the specified permissions are held */
export function hasPermission<User extends UserInfo = PermissionUser>(
  user: User | null | undefined,
  permission: string,
): boolean {
  if (!permission) return false;
  return getUserPermissions(user).includes(permission);
}

/** Whether any permission is held */
export function hasAnyPermission<User extends UserInfo = PermissionUser>(
  user: User | null | undefined,
  permissions: readonly string[],
): boolean {
  if (permissions.length === 0) return false;

  const granted = new Set(getUserPermissions(user));
  return permissions.some((permission) => granted.has(permission));
}

/** Whether full permissions are held */
export function hasAllPermissions<User extends UserInfo = PermissionUser>(
  user: User | null | undefined,
  permissions: readonly string[],
): boolean {
  if (permissions.length === 0) return true;

  const granted = new Set(getUserPermissions(user));
  return permissions.every((permission) => granted.has(permission));
}