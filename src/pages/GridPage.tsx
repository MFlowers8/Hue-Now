import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { format, parseISO, isToday } from "date-fns";
import { ArrowLeft, Camera } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";

interface PhotoItem {
  id: string;
  storage_path: string;
  picked_color_hex: string;
  delta_e_score: number;
  grid_position: number;
  publicUrl: string;
}

interface DailyColorRecord {
  id: string;
  date: string;
  target_color_hex: string;
  target_color_name: string;
  is_revealed: boolean;
}

export default function GridPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  // If a date param exists (/grid/2026-10-08), use it — otherwise use today
  const { date: dateParam } = useParams<{ date?: string }>();
  const targetDateStr = dateParam || format(new Date(), "yyyy-MM-dd");

  // Is this today's grid or a past day?
  const isViewingToday = isToday(parseISO(targetDateStr));

  const [loading, setLoading] = useState(true);
  const [dailyColor, setDailyColor] = useState<DailyColorRecord | null>(null);
  const [photos, setPhotos] = useState<PhotoItem[]>([]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadGridData = async () => {
      setLoading(true);
      try {
        // 1. Fetch the daily color record for this date
        const { data: colorRecord } = await supabase
          .from("daily_colors")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", targetDateStr)
          .maybeSingle();

        setDailyColor(colorRecord);

        // 2. Fetch all photos for this date ordered by grid position
        const { data: photoRecords } = await supabase
          .from("photos")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", targetDateStr)
          .order("grid_position", { ascending: true });

        if (photoRecords) {
          const mapped = photoRecords.map((p) => {
            const { data } = supabase.storage
              .from("photos")
              .getPublicUrl(p.storage_path);
            return { ...p, publicUrl: data.publicUrl };
          });
          setPhotos(mapped);
        }
      } catch (err) {
        console.error("Error loading grid data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadGridData();
  }, [user, targetDateStr]);

  // Build the 6-slot array — real photo or null for empty slots
  const buildGridSlots = (): (PhotoItem | null)[] => {
    const slots: (PhotoItem | null)[] = Array(6).fill(null);
    photos.forEach((photo) => {
      const index = photo.grid_position - 1; // grid_position is 1-6, array is 0-5
      if (index >= 0 && index < 6) {
        slots[index] = photo;
      }
    });
    return slots;
  };

  const gridSlots = buildGridSlots();
  const photoCount = photos.length;
  const colorHex = dailyColor?.target_color_hex || "#888888";
  const colorName = dailyColor?.target_color_name || "Unknown Color";

  // Format the display date (e.g. "October 8, 2026")
  const displayDate = format(parseISO(targetDateStr), "MMMM d, yyyy");

  // Where does the back button go?
  // Today's grid → Home (/), Past day grid → Profile (/profile)
  const handleBack = () => {
    if (isViewingToday) {
      navigate("/");
    } else {
      navigate("/profile");
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-xs uppercase tracking-widest text-neutral-400">
          Loading Collection...
        </div>
      </div>
    );
  }

  return (
    <div
      className="relative flex min-h-screen w-full flex-col bg-neutral-50 text-black select-none"
      style={{ backgroundColor: "white" }}
    >
      {/* 1. Header */}
      <header className="flex items-center justify-between px-6 pt-10 pb-4">
        <button
          onClick={handleBack}
          aria-label="Go Back"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/10 text-black backdrop-blur-md transition-all active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex flex-col items-center text-center">
          <p className="text-[11px] uppercase tracking-widest text-neutral-600 font-semibold">
            {displayDate}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            {/* Color swatch dot */}
            <span
              className="h-3 w-3 rounded-full border border-black/10 shadow-sm"
              style={{ backgroundColor: colorHex }}
            />
            <h1 className="text-lg font-black tracking-normal text-black">
              {colorName}
            </h1>
          </div>
        </div>

        {/* Right spacer to keep title centered */}
        <div className="w-10" />
      </header>

      {/* 2. Photo Count Badge */}
      <div className="flex justify-center mb-4">
        <div className="rounded-full bg-white/10 px-4 py-1 text-xs font-semibold text-neutral-400 border border-black/10">
          {photoCount}/6 Photos
        </div>
      </div>

      {/* 3. The 2×3 Grid */}
      <main className="flex-1 px-4">
        <div className="grid grid-cols-2 gap-2 w-full max-w-sm mx-auto">
          {gridSlots.map((photo, index) => (
            <div
              key={index}
              className="relative aspect-square rounded-2xl overflow-hidden shadow-md"
            >
              {photo ? (
                // Filled slot — real photo
                <>
                  <img
                    src={photo.publicUrl}
                    alt={`Photo ${index + 1}`}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      // If image fails to load, fall back to color block
                      const target = e.currentTarget;
                      target.style.display = "none";
                      const parent = target.parentElement;
                      if (parent) {
                        parent.style.backgroundColor = colorHex;
                      }
                    }}
                  />
                  {/* Match Score Badge */}
                  <div className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm border border-white/10">
                    {Math.max(0, Math.round(100 - photo.delta_e_score * 2))}%
                  </div>
                </>
              ) : (
                // Empty slot — solid color block
                <div
                  className="h-full w-full flex items-center justify-center"
                  style={{ backgroundColor: colorHex }}
                >
                  {/* Only show camera icon on today's empty slots */}
                  {isViewingToday && (
                    <button
                      onClick={() => navigate("/camera")}
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-black/20 text-white/60 transition-all active:scale-95 hover:bg-black/30"
                      aria-label="Take Photo"
                    >
                      <Camera className="h-5 w-5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>

      {/* 4. Bottom Action Button */}
      <footer className="px-6 pb-10 pt-6 w-full max-w-sm mx-auto">
        {isViewingToday && photoCount < 6 ? (
          // Today + slots remaining → "Add More Photos" button
          <button
            onClick={() => navigate("/camera")}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-black/10 py-4 text-sm font-bold text-neutral-950 shadow-xl transition-all hover:scale-105 active:scale-95"
          >
            <Camera className="h-4 w-4" />
            <span>Add More Photos ({6 - photoCount} left)</span>
          </button>
        ) : (
          // Past day OR today's grid is full → "Back Home" button
          <button
            onClick={handleBack}
            className="flex w-full items-center justify-center rounded-full bg-black/10 py-4 text-sm font-bold text-neutral-950 shadow-xl transition-all hover:scale-105 active:scale-95"
          >
            {isViewingToday ? "Back Home" : `Back to Profile`}
          </button>
        )}
      </footer>
    </div>
  );
}
