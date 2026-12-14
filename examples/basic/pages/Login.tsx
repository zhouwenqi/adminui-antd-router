import { login } from "../auth.js";

export function Login() {
  async function handleLogin() {
    await login("demo", "password");
    window.location.assign("/product/main/list");
  }

  return <button onClick={handleLogin}>Sign in</button>;
}
