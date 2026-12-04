import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  subMonths,
  parseISO,
} from "date-fns";
import { Settings } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { getDailyColorForDate } from "../lib/colorUtils";

interface ProfileData {
  username: string;
  name: string;
  avatar_url?: string;
}

interface DayTile {
  dateStr: string;
  dayNumber: number;
  targetColorHex: string;
  targetColorName: string;
  thumbnailUrl?: string;
  hasPhotos: boolean;
}

interface MonthGroup {
  monthLabel: string; // e.g. "October 2026"
  monthKey: string; // e.g. "2026-10"
  tiles: DayTile[]; // Only revealed days
}

const MONTHS_TO_LOAD = 6;

export default function ProfilePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [monthGroups, setMonthGroups] = useState<MonthGroup[]>([]);
  const [activeMonth, setActiveMonth] = useState<string>("");

  // Refs for each month section — used for sticky header tracking
  const monthRefs = useRef<Record<string, HTMLElement | null>>({});

  // ─── 1. Fetch Profile ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const fetchProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("username, name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      setProfile({
        username: data?.username || user.email?.split("@")[0] || "",
        name: data?.name || user.user_metadata?.name || "",
        avatar_url: data?.avatar_url,
      });
    };

    fetchProfile();
  }, [user]);

  // ─── 2. Fetch Calendar History ─────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const fetchHistory = async () => {
      setLoading(true);
      try {
        const today = new Date();
        const months = Array.from({ length: MONTHS_TO_LOAD }, (_, i) =>
          subMonths(today, i),
        );

        const rangeStart = format(
          startOfMonth(months[months.length - 1]),
          "yyyy-MM-dd",
        );
        const rangeEnd = format(endOfMonth(months[0]), "yyyy-MM-dd");

        // Fetch all revealed daily colors in range
        const { data: colors } = await supabase
          .from("daily_colors")
          .select("date, target_color_hex, target_color_name, is_revealed")
          .eq("user_id", user.id)
          .eq("is_revealed", true)
          .gte("date", rangeStart)
          .lte("date", rangeEnd);

        const colorsMap = new Map<string, { hex: string; name: string }>();
        colors?.forEach((c) => {
          colorsMap.set(c.date, {
            hex: c.target_color_hex,
            name: c.target_color_name,
          });
        });

        // Fetch first photo per day (slot 1 = grid_position 1)
        const { data: photos } = await supabase
          .from("photos")
          .select("date, storage_path, grid_position")
          .eq("user_id", user.id)
          .gte("date", rangeStart)
          .lte("date", rangeEnd)
          .order("grid_position", { ascending: true });

        const photoMap = new Map<string, string>();
        photos?.forEach((p) => {
          if (!photoMap.has(p.date) && p.storage_path) {
            const { data } = supabase.storage
              .from("photos")
              .getPublicUrl(p.storage_path);
            photoMap.set(p.date, data.publicUrl);
          }
        });

        // Build month groups — most recent first
        const groups: MonthGroup[] = months.map((monthDate) => {
          const mStart = startOfMonth(monthDate);
          const mEnd = endOfMonth(monthDate);
          const allDays = eachDayOfInterval({ start: mStart, end: mEnd });

          // Only include days where color was revealed
          const tiles: DayTile[] = allDays
            .filter((day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              return colorsMap.has(dateStr);
            })
            .map((day) => {
              const dateStr = format(day, "yyyy-MM-dd");
              const colorData = colorsMap.get(dateStr);
              const fallback = getDailyColorForDate(dateStr);
              const thumbnailUrl = photoMap.get(dateStr);

              return {
                dateStr,
                dayNumber: parseInt(format(day, "d"), 10),
                targetColorHex: colorData?.hex || fallback.hex,
                targetColorName: colorData?.name || fallback.name,
                thumbnailUrl,
                hasPhotos: !!thumbnailUrl,
              };
            });

          return {
            monthLabel: format(monthDate, "MMMM yyyy"),
            monthKey: format(monthDate, "yyyy-MM"),
            tiles,
          };
        });

        // Remove months with no revealed days
        setMonthGroups(groups.filter((g) => g.tiles.length > 0));
        if (groups.length > 0) setActiveMonth(groups[0].monthKey);
      } catch (err) {
        console.error("Error loading profile history:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [user]);

  // ─── 3. Scroll-based Sticky Month Header Tracking ─────────────────────────
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY + 120; // offset for header height

      let current = monthGroups[0]?.monthKey || "";
      for (const group of monthGroups) {
        const el = monthRefs.current[group.monthKey];
        if (el && el.offsetTop <= scrollY) {
          current = group.monthKey;
        }
      }
      setActiveMonth(current);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [monthGroups]);

  const activeMonthLabel =
    monthGroups.find((g) => g.monthKey === activeMonth)?.monthLabel || "";

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-white">
        <div className="animate-pulse text-xs uppercase tracking-widest text-neutral-400">
          Loading Profile...
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-white text-neutral-950 select-none pb-24">
      {/* ── 1. Hero / User Card ─────────────────────────────────────────────── */}
      <div className="bg-white px-5 pt-10 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Avatar */}
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.username}
                className="h-14 w-14 rounded-full object-cover border-2 border-neutral-200 shadow-sm"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-neutral-100 border-2 border-neutral-200 text-neutral-400 shadow-sm text-xl font-black">
                {profile?.name?.[0]?.toUpperCase() || "N"}
              </div>
            )}

            <div className="flex flex-col">
              <h1 className="text-base font-black text-neutral-950 tracking-tight">
                {profile?.name || ""}
              </h1>
              <p className="text-xs text-neutral-400 font-medium">
                @{profile?.username || ""}
              </p>
            </div>
          </div>

          {/* Settings Gear */}
          <button
            onClick={() => navigate("/settings")}
            aria-label="Settings"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-600 transition-all active:scale-95 hover:bg-neutral-200"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* ── 2. Sticky Month Label ───────────────────────────────────────────── */}
      <div className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-neutral-100 px-5 py-2.5">
        <h2 className="text-sm font-black tracking-tight text-neutral-950">
          {activeMonthLabel}
        </h2>
      </div>

      {/* ── 3. Month Groups + 3-Column Grid ────────────────────────────────── */}
      <main className="px-4 pt-4 flex flex-col gap-10">
        {monthGroups.map((group) => (
          <section
            key={group.monthKey}
            ref={(el: HTMLElement | null) => {
              monthRefs.current[group.monthKey] = el;
            }}
          >
            {/* Month Section Label (non-sticky, marks scroll position) */}
            <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-400 mb-3 px-1">
              {group.monthLabel}
            </h3>

            {/* 3-Column Day Tile Grid */}
            <div className="grid grid-cols-3 gap-2">
              {group.tiles.map((tile) => (
                <button
                  key={tile.dateStr}
                  onClick={() => navigate(`/grid/${tile.dateStr}`)}
                  className="relative aspect-square w-full rounded-2xl overflow-hidden transition-all duration-200 active:scale-95 hover:opacity-90 shadow-sm"
                >
                  {/* Inner photo container */}
                  <div
                    className="relative h-full w-full rounded-xl overflow-hidden"
                    style={{
                      borderColor: tile.targetColorHex,
                      borderStyle: "solid",
                      borderWidth: "10px",
                    }}
                  >
                    {tile.hasPhotos && tile.thumbnailUrl ? (
                      // Photo taken that day
                      <img
                        src={tile.thumbnailUrl}
                        alt={`Day ${tile.dayNumber}`}
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          // Fallback: hide broken image, show color only
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      // No photo — just show the color (inner area same color)
                      <div
                        className="h-full w-full"
                        style={{ backgroundColor: tile.targetColorHex }}
                      />
                    )}

                    {/* Day Number — centered on top of photo/color */}
                    <span className="absolute inset-0 flex items-center justify-center text-lg font-black text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]">
                      {tile.dayNumber}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        ))}

        {/* Empty State — no revealed days yet */}
        {monthGroups.length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <p className="text-sm font-semibold text-neutral-400">
              No colors revealed yet.
            </p>
            <p className="text-xs text-neutral-300 mt-1 max-w-[200px]">
              Reveal today's color on the Home screen to start your collection!
            </p>
            <button
              onClick={() => navigate("/")}
              className="mt-6 rounded-full bg-neutral-950 px-6 py-2.5 text-xs font-bold text-white transition-all hover:scale-105 active:scale-95"
            >
              Go to Home
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
