import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import Webcam from "react-webcam";
import { format } from "date-fns";
import { X, RefreshCw, Sparkles, Grid } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { getDailyColorForDate } from "../lib/colorUtils";

export default function CameraPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const webcamRef = useRef<Webcam>(null);

  const [loading, setLoading] = useState(true);
  const [isRevealed, setIsRevealed] = useState(false);
  const [targetColor, setTargetColor] = useState<{
    name: string;
    hex: string;
  } | null>(null);
  const [photoCount, setPhotoCount] = useState(0);
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment",
  );
  const [hasCameraPermission, setHasCameraPermission] = useState<
    boolean | null
  >(null);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    const checkDailyStatus = async () => {
      setLoading(true);
      try {
        // 1. Fetch today's color record
        let { data: dailyColor } = await supabase
          .from("daily_colors")
          .select("*")
          .eq("user_id", user.id)
          .eq("date", todayStr)
          .maybeSingle();

        if (!dailyColor) {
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
          dailyColor = newColor;
        }

        if (dailyColor) {
          setIsRevealed(dailyColor.is_revealed);
          setTargetColor({
            name: dailyColor.target_color_name,
            hex: dailyColor.target_color_hex,
          });
        }

        // 2. Count photos taken today (limit 6)
        const { count } = await supabase
          .from("photos")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("date", todayStr);

        setPhotoCount(count || 0);
      } catch (err) {
        console.error("Error checking camera status:", err);
      } finally {
        setLoading(false);
      }
    };

    checkDailyStatus();
  }, [user, todayStr]);

  // Capture photo from Webcam and navigate to Compare
  const capture = useCallback(() => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (!imageSrc || !targetColor) return;

    navigate("/compare", {
      state: {
        imageSrc,
        targetColorHex: targetColor.hex,
        targetColorName: targetColor.name,
        gridPosition: photoCount + 1,
      },
    });
  }, [webcamRef, navigate, targetColor, photoCount]);

  // Toggle front / back camera
  const toggleFacingMode = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  // Request / Re-request camera permissions
  const requestCameraPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((track) => track.stop());
      setHasCameraPermission(true);
      setPermissionDenied(false);
    } catch (err) {
      console.error("Camera permission request failed:", err);
      setHasCameraPermission(false);
      setPermissionDenied(true);
    }
  };

  // ─── Loading State ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-xs uppercase tracking-widest text-neutral-400">
          Initializing Camera...
        </div>
      </div>
    );
  }

  // ─── STATE 1: Color Not Revealed Yet ────────────────────────────────────────
  // Background stays dark — color is still a surprise
  if (!isRevealed) {
    return (
      <div className="relative flex min-h-screen w-full flex-col justify-between bg-neutral-950 p-8 text-white select-none">
        <div className="flex items-center justify-between pt-4">
          <button
            onClick={() => navigate("/")}
            aria-label="Back to Home"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-all active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-auto flex flex-col items-center text-center px-4">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-400/10 text-amber-400">
            <Sparkles className="h-8 w-8" />
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white">
            Reveal Today's Color First
          </h1>
          <p className="mt-2 text-sm text-neutral-400 max-w-xs leading-relaxed">
            You need to discover today's color challenge before taking any
            photos for your collection.
          </p>
          <button
            onClick={() => navigate("/reveal")}
            className="mt-8 flex items-center gap-2 rounded-full bg-white px-8 py-3.5 text-sm font-bold text-neutral-950 shadow-xl transition-all duration-300 hover:scale-105 active:scale-95"
          >
            <Sparkles className="h-4 w-4 text-amber-500 fill-amber-500" />
            Color of the Day
          </button>
        </div>

        <div className="pb-8" />
      </div>
    );
  }

  // ─── STATE 2: Daily Grid Full (6/6 photos taken) ────────────────────────────
  // Background = solid target color
  if (photoCount >= 6) {
    return (
      <div
        className="relative flex min-h-screen w-full flex-col justify-between p-8 text-white select-none transition-colors duration-700"
        style={{
          backgroundColor: targetColor ? targetColor.hex : "#0a0a0a",
        }}
      >
        <div className="flex items-center justify-between pt-4">
          <button
            onClick={() => navigate("/")}
            aria-label="Back to Home"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-md transition-all active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="my-auto flex flex-col items-center text-center px-4">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-black/20 text-white">
            <Grid className="h-8 w-8" />
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white drop-shadow-md">
            Collection Complete!
          </h1>
          <p className="mt-2 text-sm text-white/80 max-w-xs leading-relaxed">
            You've taken all 6 photos for today's color{" "}
            <span className="text-white font-semibold">
              ({targetColor?.name})
            </span>
            . Check back tomorrow for a new color!
          </p>
          <button
            onClick={() => navigate("/grid")}
            className="mt-8 flex items-center gap-2 rounded-full bg-white px-8 py-3.5 text-sm font-bold text-neutral-950 shadow-xl transition-all duration-300 hover:scale-105 active:scale-95"
          >
            View Your Grid (6/6)
          </button>
        </div>

        <div className="pb-8" />
      </div>
    );
  }

  // ─── STATE 3: Active Live Camera Viewfinder ─────────────────────────────────
  return (
    <div
      className="relative flex h-screen w-full flex-col justify-between text-white select-none overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: targetColor ? targetColor.hex : "#0a0a0a" }}
    >
      {/* 1. Camera Viewfinder — floats in the middle, color shows around it */}
      <div className="flex-1 min-h-0 flex items-center justify-center p-6">
        <div className="relative w-full max-w-[320px] aspect-[3/4] rounded-3xl overflow-hidden shadow-2xl">
          <Webcam
            ref={webcamRef}
            audio={false}
            screenshotFormat="image/jpeg"
            videoConstraints={{
              facingMode,
              aspectRatio: 3 / 4,
            }}
            onUserMedia={() => {
              setHasCameraPermission(true);
              setPermissionDenied(false);
            }}
            onUserMediaError={() => {
              setHasCameraPermission(false);
              setPermissionDenied(true);
            }}
            className="h-full w-full object-cover rounded-2xl"
          />

          {hasCameraPermission === false && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-neutral-950 p-8 text-center z-10 gap-5 rounded-2xl">
              <div className="text-4xl">📷</div>
              <div>
                <p className="text-base font-bold text-white">
                  Camera Access Needed
                </p>
                <p className="mt-1 text-xs text-neutral-400 max-w-xs leading-relaxed">
                  HUE&NOW needs your camera to capture today's color challenge.
                </p>
              </div>
              {!permissionDenied ? (
                <button
                  onClick={requestCameraPermission}
                  className="rounded-full bg-white px-7 py-3 text-sm font-bold text-neutral-950 transition-all hover:scale-105 active:scale-95"
                >
                  Allow Camera Access
                </button>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <p className="text-xs text-amber-400 font-medium max-w-xs leading-relaxed">
                    Camera is blocked in your browser settings. To enable:
                  </p>
                  <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3 text-left text-xs text-neutral-300 leading-relaxed max-w-xs">
                    <p className="font-semibold text-white mb-1">
                      On iPhone/Safari:
                    </p>
                    <p>Settings → Safari → Camera → Allow</p>
                    <p className="font-semibold text-white mt-2 mb-1">
                      On Android/Chrome:
                    </p>
                    <p>Tap the 🔒 lock icon → Permissions → Camera → Allow</p>
                  </div>
                  <button
                    onClick={requestCameraPermission}
                    className="rounded-full border border-white/20 px-7 py-3 text-sm font-medium text-white transition-all hover:bg-white/10 active:scale-95"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 2. Top Controls */}
      <header className="relative z-10 flex items-center justify-between p-6 order-first">
        <button
          onClick={() => navigate("/")}
          aria-label="Close Camera"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-md border border-white/10 transition-all active:scale-95"
        >
          <X className="h-5 w-5" />
        </button>

        {targetColor && (
          <div className="flex items-center gap-2 rounded-full bg-black/20 px-4 py-2 backdrop-blur-md border border-white/10 shadow-lg">
            <span className="text-xs font-bold text-white tracking-wide">
              {targetColor.name}
            </span>
          </div>
        )}

        <div className="flex h-11 px-3.5 items-center justify-center rounded-full bg-black/20 text-xs font-bold text-white backdrop-blur-md border border-white/10">
          {photoCount}/6
        </div>
      </header>

      {/* 3. Bottom Controls: Shutter + Flip */}
      <footer className="relative z-10 flex items-center justify-around pb-12 pt-6">
        <div className="w-12" />

        <button
          onClick={capture}
          aria-label="Take Photo"
          className="group relative flex h-20 w-20 items-center justify-center rounded-full border-4 border-white p-1 transition-all duration-200 active:scale-90"
        >
          <div className="h-full w-full rounded-full bg-white transition-all group-active:scale-95" />
        </button>

        <button
          onClick={toggleFacingMode}
          aria-label="Flip Camera"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-black/20 text-white backdrop-blur-md border border-white/10 transition-all active:scale-95"
        >
          <RefreshCw className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );
}
