import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format, subDays } from "date-fns";
import {
  Camera,
  Sparkles,
  ChevronRight,
  Image as ImageIcon,
} from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { getDailyColorForDate } from "../lib/colorUtils";

interface PhotoItem {
  id: string;
  storage_path: string;
  picked_color_hex: string;
  delta_e_score: number;
  grid_position: number;
  publicUrl?: string;
}

interface DailyColorRecord {
  id: string;
  date: string;
  target_color_hex: string;
  target_color_name: string;
  is_revealed: boolean;
}

export default function HomePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [todayRecord, setTodayRecord] = useState<DailyColorRecord | null>(null);
  const [yesterdayRecord, setYesterdayRecord] =
    useState<DailyColorRecord | null>(null);

  const [todayPhotos, setTodayPhotos] = useState<PhotoItem[]>([]);
  const [yesterdayPhotos, setYesterdayPhotos] = useState<PhotoItem[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const todayStr = format(new Date(), "yyyy-MM-dd");
  const yesterdayStr = format(subDays(new Date(), 1), "yyyy-MM-dd");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const loadHomeData = async () => {
      setLoading(true);
      try {
        // 1. Fetch or create today's daily color entry
        let { data: todayColor } = await supabase
          .from("daily_colors")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", todayStr)
          .maybeSingle();

        if (!todayColor) {
          const generated = getDailyColorForDate(todayStr);
          const { data: newColor } = await supabase
            .from("daily_colors")
            .insert({
              user_id: user.id,
              date: todayStr,
              target_color_hex: generated.hex,
              target_color_name: generated.name,
              is_revealed: false,
            })
            .select()
            .single();
          todayColor = newColor;
        }
        setTodayRecord(todayColor);

        // 2. Fetch yesterday's daily color entry
        const { data: yestColor } = await supabase
          .from("daily_colors")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", yesterdayStr)
          .maybeSingle();
        setYesterdayRecord(yestColor);

        // 3. Fetch today's photos (if revealed)
        if (todayColor?.is_revealed) {
          const { data: tPhotos } = await supabase
            .from("photos")
            .select("*")
            .eq("user_id", user.id)
            .eq("date", todayStr)
            .order("grid_position", { ascending: true });

          if (tPhotos) {
            const mapped = tPhotos.map((p) => {
              const { data } = supabase.storage
                .from("photos")
                .getPublicUrl(p.storage_path);
              return { ...p, publicUrl: data.publicUrl };
            });
            setTodayPhotos(mapped);
          }
        }

        // 4. Fetch yesterday's photos
        const { data: yPhotos } = await supabase
          .from("photos")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", yesterdayStr)
          .order("grid_position", { ascending: true });

        if (yPhotos) {
          const mapped = yPhotos.map((p) => {
            const { data } = supabase.storage
              .from("photos")
              .getPublicUrl(p.storage_path);
            return { ...p, publicUrl: data.publicUrl };
          });
          setYesterdayPhotos(mapped);
        }
      } catch (err) {
        console.error("Error loading home data:", err);
      } finally {
        setLoading(false);
      }
    };

    loadHomeData();
  }, [user, todayStr, yesterdayStr]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-sm font-medium tracking-widest uppercase text-neutral-400">
          Loading Palette...
        </div>
      </div>
    );
  }

  const isRevealed = todayRecord?.is_revealed ?? false;

  // Dynamic Theme Colors
  const activeColorHex = isRevealed
    ? todayRecord?.target_color_hex || "#0A0A0A"
    : yesterdayRecord?.target_color_hex || "#3A3A3C";

  const activeColorName = isRevealed
    ? todayRecord?.target_color_name || "Today"
    : yesterdayRecord?.target_color_name || "Yesterday";

  const displayDate = isRevealed
    ? format(new Date(), "MMMM d, yyyy")
    : format(subDays(new Date(), 1), "MMMM d, yyyy");

  const photosToDisplay = isRevealed ? todayPhotos : yesterdayPhotos;
  const currentPhoto = photosToDisplay[activePhotoIndex] || photosToDisplay[0];

  return (
    <div
      className="relative min-h-screen w-full flex flex-col justify-between transition-colors duration-700 ease-in-out select-none px-6 pt-10 pb-6"
      style={{
        background: `linear-gradient(180deg, ${activeColorHex}ee 0%, ${activeColorHex}ee 20%, #ffffff 100%)`,
      }}
    >
      {/* 1. Header Section */}
      <header className="flex flex-col items-center text-center mt-2">
        <p className="text-xs uppercase tracking-widest text-white/70 font-semibold drop-shadow-sm">
          {displayDate}
        </p>
        <h1 className="text-4xl md:text-5xl font-black tracking-tight text-white drop-shadow-md mt-1">
          {activeColorName}
        </h1>

        {/* Unrevealed Call-to-Action: "Color of the Day" Button */}
        {!isRevealed && (
          <button
            onClick={() => navigate("/reveal")}
            className="mt-6 flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-bold text-neutral-950 shadow-xl shadow-black/30 transition-all duration-300 hover:scale-105 active:scale-95"
          >
            <Sparkles className="h-4 w-4 text-amber-500 fill-amber-500" />
            Color of the Day
          </button>
        )}
      </header>

      {/* 2. Main Content Carousel / Placeholder Area */}
      <main className="my-auto flex flex-col items-center justify-center w-full max-w-sm mx-auto">
        <div className="w-full flex items-center justify-between mb-2 px-1">
          <h2 className="text-xs uppercase tracking-widest text-white/80 font-bold">
            {isRevealed ? "Today's Collection" : "Yesterday's Collection"}
          </h2>
          {photosToDisplay.length > 0 && (
            <button
              onClick={() => navigate("/grid")}
              className="text-xs text-white/70 hover:text-white flex items-center gap-0.5"
            >
              View Grid <ChevronRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Case A: Photos exist -> Carousel View */}
        {photosToDisplay.length > 0 ? (
          <div className="flex flex-col items-center w-full">
            {/* Main Featured Photo */}
            <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-neutral-900 border border-white/10 shadow-2xl">
              <img
                src={currentPhoto.publicUrl}
                alt={`Photo ${currentPhoto.grid_position}`}
                className="h-full w-full object-cover"
              />
              {/* Match Score Badge */}
              <div className="absolute top-3 right-3 rounded-full bg-black/60 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md border border-white/10">
                Match:{" "}
                {Math.max(0, Math.round(100 - currentPhoto.delta_e_score * 2))}%
              </div>
            </div>

            {/* Thumbnail Strip (if multiple photos) */}
            {photosToDisplay.length > 1 && (
              <div className="flex items-center gap-2 mt-3 overflow-x-auto py-1 max-w-full">
                {photosToDisplay.map((photo, index) => (
                  <button
                    key={photo.id}
                    onClick={() => setActivePhotoIndex(index)}
                    className={`h-12 w-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                      activePhotoIndex === index
                        ? "border-white scale-105 shadow-md"
                        : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={photo.publicUrl}
                      alt={`Thumbnail ${index + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Case B: No Photos Taken Yet */
          <div
            onClick={() => (isRevealed ? navigate("/camera") : null)}
            className={`flex aspect-[3/4] w-full flex-col items-center justify-center rounded-2xl border border-white/15 bg-white/5 backdrop-blur-md p-6 text-center shadow-xl ${
              isRevealed
                ? "cursor-pointer hover:bg-white/10 transition-colors"
                : ""
            }`}
          >
            {isRevealed ? (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 mb-4 text-white">
                  <Camera className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold text-white">Start Creating</h3>
                <p className="mt-1 text-xs text-neutral600 max-w-[200px]">
                  Find objects matching{" "}
                  <span className="font-semibold text-white">
                    {activeColorName}
                  </span>{" "}
                  and capture your 6-photo collection.
                </p>
                <div className="mt-6 rounded-full bg-white px-6 py-2.5 text-xs font-bold text-neutral-950">
                  Open Camera
                </div>
              </>
            ) : (
              <>
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white/5 mb-3 text-neutral-400">
                  <ImageIcon className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-neutral-300">
                  No Pictures
                </h3>
                <p className="mt-1 text-xs text-neutral-500 max-w-[180px]">
                  No photos were taken yesterday. Reveal today's color to get
                  started!
                </p>
              </>
            )}
          </div>
        )}
      </main>

      {/* 3. Bottom spacing anchor (BottomNav renders from AppLayout) */}
      <div className="h-2" />
    </div>
  );
}
