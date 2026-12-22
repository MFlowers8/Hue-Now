import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  User as UserIcon,
  ChevronRight,
  LogOut,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";

interface ProfileData {
  username: string;
  name: string;
  avatar_url?: string;
}

interface ToggleSetting {
  key: "is_public" | "location_enabled" | "notifications_enabled";
  label: string;
  description: string;
}

const TOGGLE_SETTINGS: ToggleSetting[] = [
  {
    key: "is_public",
    label: "Public Account",
    description: "Allow others to view your color collection",
  },
  {
    key: "location_enabled",
    label: "Location",
    description: "Tag your photos with location data",
  },
  {
    key: "notifications_enabled",
    label: "Notifications",
    description: "Get reminded to reveal your daily color",
  },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const [toggles, setToggles] = useState({
    is_public: false,
    location_enabled: false,
    notifications_enabled: true,
  });

  // ─── 1. Fetch Profile & Settings ──────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const fetchSettings = async () => {
      setLoading(true);
      try {
        const { data } = await supabase
          .from("profiles")
          .select(
            "username, name, avatar_url, is_public, location_enabled, notifications_enabled",
          )
          .eq("id", user.id)
          .maybeSingle();

        if (data) {
          setProfile({
            username: data.username || user.email?.split("@")[0] || "",
            name: data.name || user.user_metadata?.name || "",
            avatar_url: data.avatar_url,
          });
          setToggles({
            is_public: data.is_public ?? false,
            location_enabled: data.location_enabled ?? false,
            notifications_enabled: data.notifications_enabled ?? true,
          });
        } else {
          setProfile({
            username: user.email?.split("@")[0] || "",
            name: user.user_metadata?.name || "",
          });
        }
      } catch (err) {
        console.error("Error fetching settings:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, [user]);

  // ─── 3. Handle Log Out ─────────────────────────────────────────────────────
  const handleLogOut = async () => {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      navigate("/splash", { replace: true });
    } catch (err) {
      console.error("Error signing out:", err);
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-xs uppercase tracking-widest text-neutral-400">
          Loading Settings...
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-neutral-950 text-white select-none flex flex-col pb-24">
      {/* ── 1. Header ──────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-4 px-6 pt-10 pb-6">
        <button
          onClick={() => navigate("/profile")}
          aria-label="Back to Profile"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-all active:scale-95 hover:bg-white/15"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-black tracking-tight text-white">
          Settings
        </h1>
      </header>

      {/* ── 2. Profile Card ────────────────────────────────────────────────── */}
      <div className="mx-5 mb-6 flex items-center gap-4 rounded-2xl bg-white/5 border border-white/10 p-4">
        {profile?.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.username}
            className="h-14 w-14 rounded-full object-cover border-2 border-white/20"
          />
        ) : (
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-800 border-2 border-white/10 text-white text-xl font-black">
            {profile?.name?.[0]?.toUpperCase() || (
              <UserIcon className="h-6 w-6 text-neutral-400" />
            )}
          </div>
        )}

        <div className="flex flex-col flex-1">
          <p className="text-base font-bold text-white">
            {profile?.name || ""}
          </p>
          <p className="text-sm text-neutral-400">@{profile?.username || ""}</p>
        </div>

        {/* Edit Profile Arrow */}
        <button
          onClick={() => navigate("/settings/edit-profile")}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-neutral-400 hover:bg-white/15 transition-all active:scale-95"
          aria-label="Edit Profile"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* ── 2. Log Out Button ──────────────────────────────────────────────── */}
      <div className="mx-5 mt-auto">
        <button
          onClick={handleLogOut}
          disabled={loggingOut}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-white/10 border border-white/10 py-4 text-sm font-bold text-red-400 transition-all hover:bg-red-500/10 hover:border-red-500/20 active:scale-95 disabled:opacity-50"
        >
          <LogOut className="h-4 w-4" />
          <span>{loggingOut ? "Logging Out..." : "Log Out"}</span>
        </button>
      </div>
    </div>
  );
}
