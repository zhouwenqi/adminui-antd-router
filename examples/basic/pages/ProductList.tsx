import { useLoaderData } from "react-router";

export function ProductList() {
  const products = useLoaderData();
  return <pre>{JSON.stringify(products, null, 2)}</pre>;
}
