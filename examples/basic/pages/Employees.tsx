import { usePermission } from "@adminui-dev/antd-router";
import { Button } from "antd";
export default function Employees() {
  const {
    user,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
  } = usePermission();

  return (
    <>
      <div>current user{user?.uid}</div>

      {hasPermission("user:create") && (
        <Button>Create user</Button>
      )}

      {hasAnyPermission(["user:edit", "user:delete"]) && (
        <Button>Manager user</Button>
      )}

      {hasAllPermissions(["user:read", "user:export"]) && (
        <Button>Export user</Button>
      )}
    </>
  );
}