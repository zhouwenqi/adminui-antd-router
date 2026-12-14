import {
  createBrowserRouter,
  createHashRouter,
  matchRoutes,
  parsePath,
  redirect,
  type DataRouter,
  type NonIndexRouteObject,
  type RouteObject,
} from "react-router";
import type { UserInfo } from "@adminui-dev/layout";
import type { AuthStore } from "../auth/store";
import { userContext } from "../auth/context";
import type { AntdRouteHandle } from "../types";

type BrowserRouterOptions = NonNullable<Parameters<typeof createBrowserRouter>[1]>;
type HashRouterOptions = NonNullable<Parameters<typeof createHashRouter>[1]>;
type MatchedRoute = { route: { handle?: unknown } };
type RouteMiddleware = NonNullable<NonIndexRouteObject["middleware"]>[number];
type RouterLocation = { pathname: string; search?: string; hash?: string };

export interface AntdAuthOptions<User extends UserInfo = UserInfo> {
  /** App-scoped cache shared with React components through useAuth(). */
  authStore: AuthStore<User>;
  /** Return the current access token. Return null/undefined when signed out. */
  getToken: (request: Request) => string | null | undefined | Promise<string | null | undefined>;
  /** Login route. Defaults to /login. */
  loginPath?: string;
  /** Optional forbidden route. Without it, a 403 Response is thrown. */
  forbiddenPath?: string;
  /** Query parameter used to preserve the destination after login. Defaults to redirectTo. */
  redirectParam?: string;
  /** Override the default user.permissions AND check. */
  checkPermission?: (user: User, required: readonly string[]) => boolean | Promise<boolean>;
  /** Override handle.public when deciding whether a matched branch is public. */
  isPublic?: (matches: readonly MatchedRoute[], request: Request) => boolean;
}

export type AntdRouterOptions<User extends UserInfo = UserInfo> = BrowserRouterOptions & {
  auth: AntdAuthOptions<User>;
};

export type AntdHashRouterOptions<User extends UserInfo = UserInfo> = HashRouterOptions & {
  auth: AntdAuthOptions<User>;
};

const INITIAL_TOKEN = Symbol("initial-token");

interface AuthRuntime<User extends UserInfo = UserInfo> {
  auth: AntdAuthOptions<User>;
  routes: RouteObject[];
  basename: string;
  hash: boolean;
  previousToken: string | null | undefined | typeof INITIAL_TOKEN;
  lastValidatedUser: User | null;
  initialPromise?: Promise<void>;
  authorize: (
    matches: readonly MatchedRoute[],
    request: Request,
    context?: Parameters<RouteMiddleware>[0]["context"],
    location?: RouterLocation,
  ) => Promise<string | null>;
  middleware: RouteMiddleware;
}

const authRuntimes = new WeakMap<DataRouter, AuthRuntime<any>>();

function readPermissions(handle: unknown): string[] {
  if (!handle || typeof handle !== "object") return [];
  const value = (handle as AntdRouteHandle).permissions;
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function isLayoutMatch(match: MatchedRoute): boolean {
  const handle = match.route.handle;
  return Boolean(
    handle &&
      typeof handle === "object" &&
      (handle as AntdRouteHandle)["antdLayout"] === true,
  );
}

/**
 * Return only the matched branch owned by an AdminUI layout. Routes outside
 * every marked layout are intentionally not managed by the AdminUI guard.
 */
function getLayoutMatches(matches: readonly MatchedRoute[]): readonly MatchedRoute[] {
  const layoutIndex = matches.findIndex(isLayoutMatch);
  return layoutIndex < 0 ? [] : matches.slice(layoutIndex);
}

function hasPublicMatch(matches: readonly MatchedRoute[]): boolean {
  return matches.some((match) => {
    const handle = match.route.handle;
    return Boolean(
      handle &&
        typeof handle === "object" &&
        (handle as AntdRouteHandle).public === true,
    );
  });
}

function defaultPermissionCheck<User extends UserInfo>(
  user: User,
  required: readonly string[],
): boolean {
  const permissions = (user as User & { permissions?: string[] }).permissions ?? [];
  return required.every((permission) => permissions.includes(permission));
}

function locationFromRequest(request: Request, hash: boolean): RouterLocation {
  if (hash && typeof window !== "undefined" && window.location.hash) {
    const parsed = parsePath(window.location.hash.slice(1));
    return {
      pathname: parsed.pathname || "/",
      search: parsed.search,
      hash: parsed.hash,
    };
  }

  const url = new URL(request.url);
  return { pathname: url.pathname, search: url.search, hash: url.hash };
}

function createRequest(location: RouterLocation): Request {
  const pathname = location.pathname.startsWith("/") ? location.pathname : `/${location.pathname}`;
  const url = new URL(`${pathname}${location.search ?? ""}`, window.location.origin);
  return new Request(url);
}

function getDestination(location: RouterLocation): string {
  return `${location.pathname}${location.search ?? ""}${location.hash ?? ""}`;
}

function createLoginRedirect(
  loginPath: string,
  redirectParam: string,
  location: RouterLocation,
  request: Request,
): string {
  const target = new URL(loginPath, request.url);
  target.searchParams.set(redirectParam, getDestination(location));
  return `${target.pathname}${target.search}${target.hash}`;
}

function createAuthRuntime<User extends UserInfo>(
  routes: RouteObject[],
  auth: AntdAuthOptions<User>,
  basename = "/",
  hash = false,
): AuthRuntime<User> {
  const runtime: AuthRuntime<User> = {
    auth,
    routes,
    basename,
    hash,
    previousToken: INITIAL_TOKEN,
    lastValidatedUser: null,
    authorize: async () => null,
    middleware: undefined as unknown as RouteMiddleware,
  };

  runtime.authorize = async (matches, request, context, explicitLocation) => {
    if (matches.length === 0) return null;

    // antd-layout only owns route branches rooted at handle["antdLayout"] === true.
    // Login, forbidden, not-found, and other standalone routes pass through.
    const layoutMatches = getLayoutMatches(matches);
    if (layoutMatches.length === 0) return null;

    const location = explicitLocation ?? locationFromRequest(request, hash);
    const requiredPermissions = [
      ...new Set(layoutMatches.flatMap((match) => readPermissions(match.route.handle))),
    ];
    const isPublic = auth.isPublic?.(layoutMatches, request) ?? hasPublicMatch(layoutMatches);

    // Public branches without permission requirements do not need a session lookup.
    if (isPublic && requiredPermissions.length === 0) {
      const currentUser = auth.authStore.getUser();
      if (currentUser && context) context.set(userContext, currentUser);
      return null;
    }

    const token = await auth.getToken(request);
    if (!token) {
      runtime.previousToken = null;
      runtime.lastValidatedUser = null;
      auth.authStore.clear();
      return createLoginRedirect(
        auth.loginPath ?? "/login",
        auth.redirectParam ?? "redirectTo",
        location,
        request,
      );
    }

    const snapshot = auth.authStore.getSnapshot();
    const tokenChanged = runtime.previousToken !== token;
    let user: User | null;

    // A preloaded user (e.g. immediately after login) is trusted on the first
    // protected navigation. Later token changes force a fresh user request.
    if (
      snapshot.status === "authenticated" &&
      snapshot.user &&
      (runtime.previousToken === INITIAL_TOKEN || snapshot.user !== runtime.lastValidatedUser)
    ) {
      // A user explicitly supplied through authStore.setUser() (e.g. after login)
      // is already authoritative for the newly stored token.
      user = snapshot.user;
    } else if (tokenChanged) {
      user = await auth.authStore.refreshUser(request);
    } else {
      user = await auth.authStore.fetchUser(request);
    }

    runtime.previousToken = token;
    runtime.lastValidatedUser = user;

    if (!user) {
      return createLoginRedirect(
        auth.loginPath ?? "/login",
        auth.redirectParam ?? "redirectTo",
        location,
        request,
      );
    }

    if (context) context.set(userContext, user);

    if (requiredPermissions.length > 0) {
      const allowed = auth.checkPermission
        ? await auth.checkPermission(user, requiredPermissions)
        : defaultPermissionCheck(user, requiredPermissions);

      if (!allowed) {
        if (auth.forbiddenPath) return auth.forbiddenPath;
        throw new Response("Forbidden", { status: 403, statusText: "Forbidden" });
      }
    }

    return null;
  };

  runtime.middleware = async ({ request, context }, next) => {
    const location = locationFromRequest(request, hash);
    const matches = matchRoutes(routes, location, basename) ?? [];
    const destination = await runtime.authorize(matches, request, context, location);
    if (destination) throw redirect(destination);
    return next();
  };

  return runtime;
}

/**
 * Inject one internal client middleware into each top-level route. A top-level
 * middleware is part of every matched branch, so it can inspect the complete
 * match chain without rewriting nested loaders or user middleware.
 */
function addAuthMiddleware(
  routes: RouteObject[],
  middleware: RouteMiddleware,
): RouteObject[] {
  return routes.map((route) => {
    const current = route as NonIndexRouteObject;
    return {
      ...route,
      middleware: [middleware, ...(current.middleware ?? [])],
    } as RouteObject;
  });
}

/** Get the AuthStore associated with an AdminUI-created router. */
export function getAntdAuthStore(router: DataRouter): AuthStore<any> | undefined {
  return authRuntimes.get(router)?.auth.authStore;
}

/**
 * Authenticate the router's initial location before rendering RouterProvider.
 * The same AuthStore is used by the internal middleware for later navigation.
 */
export function initializeAntdRouterAuth(router: DataRouter): Promise<void> {
  const runtime = authRuntimes.get(router);
  if (!runtime) {
    return Promise.reject(
      new Error("AntdRouterProvider requires a router created by createAntdBrowserRouter or createAntdHashRouter."),
    );
  }

  if (runtime.initialPromise) return runtime.initialPromise;

  runtime.initialPromise = (async () => {
    const location = router.state.location;
    const request = createRequest(location);
    const matches = router.state.matches as unknown as MatchedRoute[];
    const destination = await runtime.authorize(matches, request, undefined, location);

    if (destination) {
      await router.navigate(destination, { replace: true });
    }
  })();

  return runtime.initialPromise;
}

/** Create a browser data router with integrated authentication and route authorization. */
export function createAntdBrowserRouter<User extends UserInfo = UserInfo>(
  routes: RouteObject[],
  options: AntdRouterOptions<User>,
) {
  const { auth, ...routerOptions } = options;
  const basename = routerOptions.basename ?? "/";
  const runtime = createAuthRuntime(routes, auth, basename, false);
  const router = createBrowserRouter(addAuthMiddleware(routes, runtime.middleware), {
    ...routerOptions,
    future: { ...routerOptions.future },
  });

  authRuntimes.set(router, runtime);
  return router;
}

/** Create a hash data router with integrated authentication and route authorization. */
export function createAntdHashRouter<User extends UserInfo = UserInfo>(
  routes: RouteObject[],
  options: AntdHashRouterOptions<User>,
) {
  const { auth, ...routerOptions } = options;
  const basename = routerOptions.basename ?? "/";
  const runtime = createAuthRuntime(routes, auth, basename, true);
  const router = createHashRouter(addAuthMiddleware(routes, runtime.middleware), {
    ...routerOptions,
    future: { ...routerOptions.future },
  });

  authRuntimes.set(router, runtime);
  return router;
}
