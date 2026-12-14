import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import { RouterProvider } from "react-router/dom";
import type { DataRouter, DataRouteObject } from "react-router";
import { getMenus } from "./router/menus";
import { getAntdAuthStore, initializeAntdRouterAuth } from "./router/create";
import type { MenuRouteObject } from "./types";
import { AntdRouterContext, LayoutRouterContext, onMatchMenu } from "./hooks/useAntdRouter";

export interface AntdRouterProviderProps {
  router: DataRouter;
  fallback?: ReactNode;
}

type RouterWithRoutes = DataRouter & { routes: DataRouteObject[] };

/**
 * Builds menu data and completes the initial authentication check before the
 * protected route tree is rendered. Subsequent navigations are guarded by the
 * internal React Router client middleware installed by the router factory.
 */
export function AntdRouterProvider({ router, fallback }: AntdRouterProviderProps) {
  const { menuMap, routes, authStore } = useMemo(() => {
    const routerRoutes = (router as RouterWithRoutes).routes;
    if (!Array.isArray(routerRoutes)) {
      throw new Error(
        "AntdRouterProvider expected router.routes to contain the initialized React Router route tree.",
      );
    }

    const authStore = getAntdAuthStore(router);
    if (!authStore) {
      throw new Error(
        "AntdRouterProvider requires a router created by createAntdBrowserRouter or createAntdHashRouter.",
      );
    }

    const routes = routerRoutes as MenuRouteObject[];
    return { menuMap: getMenus(routes), routes, authStore };
  }, [router]);

 

  const [ready, setReady] = useState(false);
  const [authError, setAuthError] = useState<unknown>(null);

  useEffect(() => {
    let active = true;
    initializeAntdRouterAuth(router).then(
      () => {
        if (active) setReady(true);
      },
      (error: unknown) => {
        if (active) setAuthError(error);
      },
    );

    return () => {
      active = false;
    };
  }, [router]);  

  if (authError) throw authError;

  if (!ready) return <>{fallback ?? null}</>;

  return (
    <Suspense fallback={fallback}>
      <AntdRouterContext.Provider value={{ menuMap, routes, authStore }}>       
        <LayoutRouterContext.Provider value={{matchMenuData:onMatchMenu}}> 
          <RouterProvider router={router} />
        </LayoutRouterContext.Provider>
      </AntdRouterContext.Provider>
    </Suspense>
  );
}
