import { AntdRouterProvider } from "@adminui-dev/antd-router";
import { router } from "./routes.js";

export function App() {
  return (
    <AntdRouterProvider
      router={router}
      fallback={<div>Retrieving user information...</div>}
    />
  );
}
