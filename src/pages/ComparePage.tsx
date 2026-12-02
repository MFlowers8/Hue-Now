import { useEffect, useRef, useState, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Color from "colorjs.io";
import { format } from "date-fns";
import { ArrowLeft, Check, RefreshCw, Pipette } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";

interface LocationState {
  imageSrc?: string;
  targetColorHex?: string;
  targetColorName?: string;
  gridPosition?: number;
}

// Convert RGB to #RRGGBB hex string
function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

// Calculate match percentage using Delta-E (CIEDE2000)
// Delta-E <= 2 is barely noticeable; > 50 is very different
function calculateDeltaEAndMatch(
  pickedHex: string,
  targetHex: string,
): { deltaE: number; matchPercent: number } {
  try {
    const c1 = new Color(pickedHex);
    const c2 = new Color(targetHex);
    const deltaE = c1.deltaE2000(c2); // Compares the two colors

    // Convert Delta-E (0-100 range roughly) into an intuitive 0-100% score
    // Delta-E 0 = 100%, Delta-E >= 50 = ~0%
    const matchPercent = Math.max(
      0,
      Math.min(100, Math.round(100 - deltaE * 2)),
    );
    return { deltaE: Number(deltaE.toFixed(2)), matchPercent };
  } catch (err) {
    console.error("Error calculating Delta-E:", err);
    return { deltaE: 50, matchPercent: 50 };
  }
}

export default function ComparePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const state = (location.state || {}) as LocationState;
  const {
    imageSrc,
    targetColorHex = "#E97451",
    targetColorName = "Burnt Sienna",
    gridPosition = 1,
  } = state;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageObjRef = useRef<HTMLImageElement | null>(null);

  const [pickedColor, setPickedColor] = useState<string | null>(null);
  const [tapPosition, setTapPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const [deltaE, setDeltaE] = useState<number>(0);
  const [matchScore, setMatchScore] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  // If user refreshed directly on /compare without imageSrc, return to camera
  useEffect(() => {
    if (!imageSrc) {
      navigate("/camera", { replace: true });
    }
  }, [imageSrc, navigate]);

  // Load the captured image into canvas and pick center pixel as initial default
  useEffect(() => {
    if (!imageSrc) return;

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageSrc;
    img.onload = () => {
      imageObjRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;

      canvas.width = img.width;
      canvas.height = img.height;

      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(img, 0, 0, img.width, img.height);

      // Sample center pixel by default
      const centerX = Math.floor(img.width / 2);
      const centerY = Math.floor(img.height / 2);
      sampleColorAtPixel(centerX, centerY);
    };
  }, [imageSrc]);

  // Sample RGBA from canvas at coordinates and compute match
  const sampleColorAtPixel = useCallback(
    (canvasX: number, canvasY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      const pixel = ctx.getImageData(canvasX, canvasY, 1, 1).data;
      const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);

      setPickedColor(hex);
      const { deltaE: dE, matchPercent } = calculateDeltaEAndMatch(
        hex,
        targetColorHex,
      );
      setDeltaE(dE);
      setMatchScore(matchPercent);
    },
    [targetColorHex],
  );

  // Handle tap / click on the canvas to eyedrop
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const canvasX = Math.floor(clientX * scaleX);
    const canvasY = Math.floor(clientY * scaleY);

    setTapPosition({ x: clientX, y: clientY });
    sampleColorAtPixel(canvasX, canvasY);
  };

  // Convert base64 dataUrl to raw binary Blob object for Supabase Storage
  const dataURLtoBlob = (dataurl: string): Blob => {
    const arr = dataurl.split(",");
    const mime = arr[0].match(/:(.*?);/)?.[1] || "image/jpeg";
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
      u8arr[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8arr], { type: mime });
  };

  // Save to Supabase and navigate to Grid
  const handleAddToCollection = async () => {
    if (!user || !imageSrc || !pickedColor) return;
    setSaving(true);
    setError(null);

    try {
      // 1. Fetch today's daily_color id
      const { data: dailyColor } = await supabase
        .from("daily_colors")
        .select("id")
        .eq("user_id", user.id)
        .eq("date", todayStr)
        .single();

      if (!dailyColor) throw new Error("Today's color record was not found.");

      // 2. Upload photo blob to Supabase Storage bucket 'photos'
      const blob = dataURLtoBlob(imageSrc);
      const filePath = `${user.id}/${todayStr}/slot_${gridPosition}_${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("photos")
        .upload(filePath, blob, {
          contentType: "image/jpeg",
          upsert: true,
        });

      if (uploadError) throw uploadError;

      // 3. Insert record into `photos` table
      const { error: insertError } = await supabase.from("photos").insert({
        user_id: user.id,
        daily_color_id: dailyColor.id,
        storage_path: filePath,
        picked_color_hex: pickedColor,
        delta_e_score: deltaE,
        grid_position: gridPosition,
        date: todayStr,
      });

      if (insertError) throw insertError;

      // 4. Navigate to Grid collection view
      navigate("/grid");
    } catch (err: any) {
      console.error("Save photo error:", err);
      setError(err.message || "Failed to save photo. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!imageSrc) return null;

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between bg-neutral-50 p-6 text-black select-none">
      {/* 1. Top Header */}
      <header className="flex items-center justify-between pt-2">
        <button
          onClick={() => navigate("/camera")}
          aria-label="Back to Camera"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-black/10 text-black backdrop-blur-md transition-all active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 rounded-full bg-black/10 px-4 py-1.5 text-xs font-semibold backdrop-blur-md">
          <Pipette className="h-3.5 w-3.5 text-amber-400" />
          <span>Tap photo to pick color</span>
        </div>

        <div className="w-10" />
      </header>

      {/* 2. Photo Canvas with Eyedropper Reticle */}
      <main className="my-auto flex flex-col items-center">
        <div className="relative w-full max-w-[320px] aspect-[3/4] rounded-3xl overflow-hidden shadow-2xl border border-white/10 bg-black">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasClick}
            className="h-full w-full object-cover cursor-crosshair touch-none"
          />

          {/* Interactive Tap Reticle Ring */}
          {tapPosition && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-xl transition-all duration-75 flex items-center justify-center"
              style={{
                left: `${tapPosition.x}px`,
                top: `${tapPosition.y}px`,
                width: "40px",
                height: "40px",
                backgroundColor: pickedColor
                  ? `${pickedColor}40`
                  : "transparent",
              }}
            >
              <div
                className="h-3 w-3 rounded-full border border-white shadow-sm"
                style={{ backgroundColor: pickedColor || "#FFF" }}
              />
            </div>
          )}
        </div>

        {/* 3. Color Comparison Card */}
        {pickedColor && (
          <div className="mt-5 w-full max-w-[320px] rounded-2xl bg-black/10 border border-black/10 py-4 px-4 backdrop-blur-md flex items-center justify-between gap-3 shadow-x">
            {/* Picked Swatch */}
            <div className="flex items-center gap-2.5">
              <div
                className="h-8 w-8 rounded-xl border border-black/30 shadow-md shrink-0"
                style={{ backgroundColor: pickedColor }}
              />
              <div className="text-left">
                <p className="text-[10px] uppercase tracking-wider text-neutral-600 font-bold">
                  Picked
                </p>
                <p className="text-xs font-mono font-bold text-black">
                  {pickedColor}
                </p>
              </div>
            </div>

            {/* Match Percentage Badge */}
            <div className="flex flex-col items-center px-2 py-1 rounded-xl bg-black/15 border border-black/10">
              <span className="text-[10px] text-neutral-600 font-semibold uppercase">
                Match
              </span>
              <span
                className={`text-base font-black ${
                  matchScore >= 80
                    ? "text-green-700"
                    : matchScore >= 50
                      ? "text-amber-600"
                      : "text-red-500"
                }`}
              >
                {matchScore}%
              </span>
            </div>

            {/* Target Swatch */}
            <div className="flex items-center gap-2.5">
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-wider text-neutral-600 font-bold">
                  Target
                </p>
                <p className="text-xs font-medium text-black max-w-[70px] truncate">
                  {targetColorName}
                </p>
              </div>
              <div
                className="h-8 w-8 rounded-xl border border-black/30 shadow-md shrink-0"
                style={{ backgroundColor: targetColorHex }}
              />
            </div>
          </div>
        )}

        {error && (
          <p className="mt-3 text-xs text-red-400 text-center">{error}</p>
        )}
      </main>

      {/* 4. Action Buttons (Retake vs Add to Collection) */}
      <footer className="flex flex-col gap-3 pb-4 w-full max-w-[320px] mx-auto">
        <button
          onClick={handleAddToCollection}
          disabled={saving || !pickedColor}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-black/10 py-3.5 text-sm font-bold text-neutral-950 shadow-xl transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
        >
          <Check className="h-4 w-4 stroke-[3]" />
          <span>
            {saving ? "Adding to Collection..." : "Add to Collection"}
          </span>
        </button>

        <button
          onClick={() => navigate("/camera")}
          disabled={saving}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-black/10 py-3 text-xs font-semibold text-neutral-800 backdrop-blur-md transition-all hover:bg-black/15 active:scale-95 disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retake Photo</span>
        </button>
      </footer>
    </div>
  );
}
