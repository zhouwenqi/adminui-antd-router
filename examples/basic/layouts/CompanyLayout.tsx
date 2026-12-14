import { AntdLayout } from "@adminui-dev/antd-layout";
import { useAntdRouter } from "../../../src/index.js";

export function CompanyLayout() {
  const { menuData } = useAntdRouter("/company/main");
  return <AntdLayout menuData={menuData} />;
}
