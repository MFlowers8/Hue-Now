import { useLocation, useNavigate } from "react-router-dom";
import { Home, Camera, User } from "lucide-react";

export default function BottomNav() {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { label: "Home", path: "/", icon: Home },
    { label: "Camera", path: "/camera", icon: Camera },
    { label: "Profile", path: "/profile", icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 flex h-20 items-center justify-around border-t border-white/10 bg-neutral-900/30 px-6 backdrop-blur-lg">
      {navItems.map((item) => {
        const Icon = item.icon;
        // Active check: matches path exactly, or handles sub-routes
        const isActive =
          item.path === "/"
            ? location.pathname === "/"
            : location.pathname.startsWith(item.path);

        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            aria-label={item.label}
            className={`flex flex-col items-center justify-center gap-1 transition-all duration-200 ${
              isActive
                ? "scale-105 text-black"
                : "text-neutral-500 hover:text-neutral-300"
            }`}
          >
            <Icon className="h-6 w-6" strokeWidth={isActive ? 2.5 : 1.8} />
            <span className="text-[11px] font-medium tracking-wide">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
