import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function ProfilePage() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut();
    navigate("/splash");
  };

  return (
    <div>
      {/* Your existing home page content */}

      {/* Logout Button */}
      <button
        onClick={handleLogout}
        className="flex items-center gap-2 rounded-full bg-neutral-800 px-4 py-2 text-sm text-neutral-300 transition-all hover:bg-neutral-700 active:scale-95"
      >
        <LogOut className="h-4 w-4" />
        Log Out
      </button>
    </div>
  );
}
