import { Outlet } from "react-router";

export default function PlayerLayout() {
  return (
    <div className="w-screen h-screen bg-black overflow-hidden">
      <Outlet />
    </div>
  );
}
