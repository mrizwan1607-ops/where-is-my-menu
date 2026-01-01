import { redirect } from "react-router";

export function loader() {
  return redirect("/cms");
}

export default function Index() {
  return null;
}
