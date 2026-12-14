import type { AdminRouteObject } from "@adminui-dev/antd-router";
import { createAntdBrowserRouter } from "@adminui-dev/antd-router";
import { authStore, getAccessToken, type AppUser } from "./auth.js";
import { BlockOutlined,CarryOutOutlined } from "@ant-design/icons"

import { Login } from "./pages/Login.js";
import { Forbidden } from "./pages/Forbidden.js";
import { ProductLayout } from "./layouts/ProductLayout.js";
import { ProductList } from "./pages/ProductList.js";
import { CompanyLayout } from "./layouts/CompanyLayout.js";
import { Employees } from "./pages/Employees.js";

export const routes: AdminRouteObject[] = [
  {
    path: "/login",
    Component: Login,
    handle: { public: true },
  },
  {
    path: "/403",
    Component: Forbidden,
    handle: { public: true },
  },
  {
    path: "/product",
    children: [
      {
        path: "main",
        Component: ProductLayout,
        handle: {
          "antdLayout": true,
          icon: <BlockOutlined />,
        },
        children: [
          {
            path: "list",
            Component: ProductList,
            loader: async ({ request }) => {
              const response = await fetch("/api/products", {
                signal: request.signal,
              });
              if (!response.ok) throw response;
              return response.json();
            },
            handle: {
              icon: <CarryOutOutlined />,
              permissions: ["product:list"],
            },
          },
        ],
      },
    ],
  },
  {
    path: "/company",
    children: [
      {
        path: "main",
        Component: CompanyLayout,
        handle: {
          "antdLayout": true,
        },
        children: [
          {
            path: "employees",
            Component: Employees,
            handle: {
              permissions: ["company:employee:list"],
            },
          },
        ],
      },
    ],
  },
];

export const router = createAntdBrowserRouter<AppUser>(routes, {
  auth: {
    authStore,
    getToken: () => getAccessToken(),
    loginPath: "/login",
    forbiddenPath: "/403",
  },
  basename: "/",
});
