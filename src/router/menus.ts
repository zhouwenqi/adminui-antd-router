import type { MenuData, UserInfo } from "@adminui-dev/layout";
import type { MenuRouteObject, MenuMap, PermissionChecker } from "../types";
import { matchPath } from "react-router";
import { capitalize, getRelativeRoutePath, normalizePath, resolveRoutePath, toMenuName } from "./path";

const RESERVED_HANDLE_KEYS = new Set(["antdLayout", "permissions", "children"]);

function getMenuFields(handle: unknown): Record<string, unknown> {
  if (!handle || typeof handle !== "object") return {};
  return Object.fromEntries(
    Object.entries(handle as Record<string, unknown>).filter(([key]) => !RESERVED_HANDLE_KEYS.has(key)),
  );
}

function isMenuRoot(route: MenuRouteObject): boolean {
  return Boolean(
    route.handle &&
      typeof route.handle === "object" &&
      (route.handle as Record<string, unknown>)["antdLayout"] === true,
  );
}

function getPermissions(route: MenuRouteObject): string[] {
  if (!route.handle || typeof route.handle !== "object") return [];
  const value = (route.handle as Record<string, unknown>).permissions;
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function canAccess<User extends UserInfo>(
  route: MenuRouteObject,
  user: User | null,
  checker?: PermissionChecker<User>,
): boolean {
  const required = getPermissions(route);
  if (required.length === 0) return true;
  if (!user) return false;
  if (checker) return checker(user, required);
  const permissions = (user as User & { permissions?: string[] }).permissions ?? [];
  return required.every((permission) => permissions.includes(permission));
}

function buildMenuNode<User extends UserInfo>(
  route: MenuRouteObject,
  parentFullPath: string,
  isRoot: boolean,
  user?: User | null,
  checker?: PermissionChecker<User>,
): MenuData | MenuData[] | undefined {
  if (route.index || (isMenuRoot(route) && !isRoot)) return undefined;

  const fullPath = resolveRoutePath(parentFullPath, route.path);
  if (user !== undefined && !canAccess(route, user, checker)) return undefined;

  // Pathless layout routes are structural only: lift their children into the current level.
  if (!route.path) {
    const lifted: MenuData[] = [];
    for (const child of route.children ?? []) {
      const item = buildMenuNode(child, fullPath, false, user, checker);
      if (Array.isArray(item)) lifted.push(...item);
      else if (item) lifted.push(item);
    }
    return lifted;
  }

  const routeSegment = isRoot
    ? getRelativeRoutePath(parentFullPath, fullPath) || route.path.replace(/^\//, "")
    : getRelativeRoutePath(parentFullPath, fullPath);
  const name = toMenuName(routeSegment);
  const children: MenuData[] = [];

  for (const child of route.children ?? []) {
    const item = buildMenuNode(child, fullPath, false, user, checker);
    if (Array.isArray(item)) children.push(...item);
    else if (item) children.push(item);
  }

  const handle = route.handle && typeof route.handle === "object" ? route.handle as any : {}
  const menuItems = getMenuFields(handle)
  

  return {
    ...menuItems,
    name: handle.name || name,
    path: isRoot ? fullPath : routeSegment,
    label: handle.label || capitalize(name),
    ...(children.length ? { children } : {}),
  } as MenuData;
}

/** Build all AdminUI menus found in a React Router route tree. */
export function getMenus(routes: readonly MenuRouteObject[]): MenuMap {
  const result: MenuMap = new Map();
  const scan = (nodes: readonly MenuRouteObject[], parentPath: string): void => {
    for (const route of nodes) {
      const fullPath = resolveRoutePath(parentPath, route.path);
      if (isMenuRoot(route)) {
        if (!route.path) throw new Error('A route marked with handle["antdLayout"] must define a path.');
        const node = buildMenuNode(route, parentPath, true);
        if (node && !Array.isArray(node)) result.set(fullPath, node);
      }
      scan(route.children ?? [], fullPath);
    }
  };
  scan(routes, "/");
  return result;
}


/**
 * Build one permission-filtered menu by its full menu-root path.
 * Pass `null` to hide protected menu entries when no user is authenticated.
 * Multiple permissions use AND semantics.
 */
export function getAuthorizedMenus<User extends UserInfo = UserInfo>(
  routes: readonly MenuRouteObject[],
  menuRootPath: string,
  user: User | null,
  checker?: PermissionChecker<User>,
): MenuData | undefined {
  const target = normalizePath(menuRootPath);
  const find = (
    nodes: readonly MenuRouteObject[],
    parentPath: string,
  ): MenuRouteObject | undefined => {
    for (const route of nodes) {
      const fullPath = resolveRoutePath(parentPath, route.path);

      if (
        isMenuRoot(route) &&
        matchPath({ path: fullPath, end: true }, target)
      ) {
        return route;
      }

      const nested = find(route.children ?? [], fullPath);
      if (nested) return nested;
    }
    return undefined;
  };

  const root = find(routes, "/");
  if (!root) return undefined;
  const node = buildMenuNode(root, getParentPath(routes, target), true, user, checker);
  return node && !Array.isArray(node) ? node : undefined;
}

function getParentPath(
  routes: readonly MenuRouteObject[],
  target: string,
): string {
  let parentPath = "/";

  const visit = (
    nodes: readonly MenuRouteObject[],
    parent: string,
  ): boolean => {
    for (const route of nodes) {
      const full = resolveRoutePath(parent, route.path);

      if (
        isMenuRoot(route) &&
        matchPath({ path: full, end: true }, target)
      ) {
        parentPath = parent;
        return true;
      }

      if (visit(route.children ?? [], full)) return true;
    }

    return false;
  };

  visit(routes, "/");
  return parentPath;
}