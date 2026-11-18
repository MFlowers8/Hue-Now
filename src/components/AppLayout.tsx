import { Outlet, useLocation } from "react-router-dom";
import BottomNav from "./BottomNav";

export default function AppLayout() {
  const location = useLocation();

  // Pages where BottomNav should be hidden
  const hideNavOn = ["/camera", "/reveal", "/compare", "/grid"];
  const showNav = !hideNavOn.some((path) => location.pathname.startsWith(path));

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex flex-col">
      <main className={`flex-1 ${showNav ? "pb-20" : ""}`}>
        <Outlet />
      </main>

      {showNav && <BottomNav />}
    </div>
  );
}
