export { AntdRouterProvider } from "./AntdRouterProvider.js";
export type { AntdRouterProviderProps } from "./AntdRouterProvider.js";

export { useAntdRouter, AntdRouterContext } from "./hooks/useAntdRouter.js";
export type { AntdRouterContextValue } from "./hooks/useAntdRouter.js";

export { createAntdBrowserRouter, createAntdHashRouter } from "./router/create.js";
export type { AntdAuthOptions, AntdRouterOptions, AntdHashRouterOptions } from "./router/create.js";
export { getMenus, getAuthorizedMenus } from "./router/menus.js";
export { normalizePath, resolveRoutePath } from "./router/path.js";

export { userContext, getUserFromContext } from "./auth/context.js";
export { createAuthStore } from "./auth/store.js";
export { useAuth } from "./auth/useAuth.js";
export type {
  AuthStatus,
  AuthState,
  AuthStore,
  AuthStoreOptions,
  FetchUserOptions,
} from "./auth/store.js";

export type {
  AntdRouteHandle,
  AntdRouteObject,
  AntdDataRouteObject,
  MenuRouteObject,
  AdminUser,
  PermissionChecker,
  MenuMap,
} from "./types.js";

export { hasPermission, hasAnyPermission, hasAllPermissions } from "./auth/permissions.js";
export type { PermissionUser } from "./auth/permissions.js";

export { usePermission } from "./hooks/usePermission.js";
export type { PermissionMethods } from "./hooks/usePermission.js";