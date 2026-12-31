import type { MenuData, UserInfo } from "@adminui-dev/layout";
import type { DataRouteObject, RouteObject } from "react-router";

/** Metadata supported by this adapter in a React Router route's handle. */
export interface AntdRouteHandle {
  /** Marks this route as the root of an AdminUI menu/layout. */
  "antdLayout"?: boolean;
  /** Marks a route as public (no session lookup when it has no permissions). */
  public?: boolean;
  /** Permissions required to access this route. Multiple values use AND. */
  permissions?: string[];
  /** Optional menu label. Defaults to the capitalized route name. */
  label?: string;
  /** Menu data */
  [key: string]: unknown;
}

export interface MenuRouteObject {
  path?: string;
  index?: boolean;
  handle?: unknown;
  children?: MenuRouteObject[];
}

export type AntdRouteObject = RouteObject & {
  handle?: AntdRouteHandle;
  children?: AntdRouteObject[];
};

export type AntdDataRouteObject = DataRouteObject & {
  handle?: AntdRouteHandle;
  children?: AntdDataRouteObject[];
};

export type AdminUser = UserInfo & {
  permissions?: string[];
};

export type PermissionChecker<User extends UserInfo = AdminUser> = (
  user: User,
  required: readonly string[],
) => boolean;

export type MenuMap = Map<string, MenuData>;
