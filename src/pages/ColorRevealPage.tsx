import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { ArrowRight } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";
import { getDailyColorForDate } from "../lib/colorUtils";

export default function ColorRevealPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  // 4 Reveal Steps: 1 -> 2 -> 3 -> 4
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [targetColor, setTargetColor] = useState<{ name: string; hex: string }>(
    {
      name: "",
      hex: "#000000",
    },
  );
  const [loading, setLoading] = useState(true);

  const todayStr = format(new Date(), "yyyy-MM-dd");

  useEffect(() => {
    if (!user) return;

    const loadColor = async () => {
      // 1. Get or create today's color
      const { data } = await supabase
        .from("daily_colors")
        .select("*")
        .eq("user_id", user.id)
        .eq("date", todayStr)
        .maybeSingle();

      if (data) {
        setTargetColor({
          name: data.target_color_name,
          hex: data.target_color_hex,
        });
      } else {
        const generated = getDailyColorForDate(todayStr);
        await supabase.from("daily_colors").insert({
          user_id: user.id,
          date: todayStr,
          target_color_hex: generated.hex,
          target_color_name: generated.name,
          is_revealed: false,
        });
        setTargetColor(generated);
      }
      setLoading(false);
    };

    loadColor();
  }, [user, todayStr]);

  // Timed Sequence
  useEffect(() => {
    if (loading) return;

    // Step 1 -> Step 2 (Color fills screen after 1.8s)
    const timer1 = setTimeout(() => setStep(2), 1800);

    // Step 2 -> Step 3 (Color name fades in after 1.2s)
    const timer2 = setTimeout(() => setStep(3), 3200);

    // Step 3 -> Step 4 ("Start Creating" button appears after 1.2s)
    const timer3 = setTimeout(() => setStep(4), 4200);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [loading]);

  // Handle "Start Creating" Click
  const handleStartCreating = async () => {
    if (!user) return;

    // 1. Mark today's color as revealed in database
    await supabase
      .from("daily_colors")
      .update({
        is_revealed: true,
        revealed_at: new Date().toISOString(),
      })
      .eq("user_id", user.id)
      .eq("date", todayStr);

    // 2. Navigate back to Home (now in the updated today's state)
    navigate("/");
  };

  // Fast forward if user taps anywhere on screen before Step 4
  const handleScreenTap = () => {
    if (step < 4) {
      setStep(4);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-sm font-medium tracking-widest uppercase text-neutral-400">
          Preparing Palette...
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={handleScreenTap}
      className="relative flex min-h-screen w-full flex-col itmes-center justify-center p-8 select-none transition-colors duration-1000 ease-out"
      style={{
        backgroundColor: step === 1 ? "#0a0a0a" : targetColor.hex,
      }}
    >
      {/* Step 1: "The Color of the Day is..." */}
      {step === 1 && (
        <div className="flex flex-col items-center text-center animate-fade-in">
          <p className="text-4xl md:text-5xl font-black text-white leading-tight drop-shadow-md">
            The Color
            <br />
            of the Day is...
          </p>
        </div>
      )}

      {/* Step 3 & 4: Name of Color */}
      {(step === 3 || step === 4) && (
        <div className="flex flex-col items-center text-center transition-all duration-700 ease-out animate-fade-in">
          <h1 className="text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-lg pb-6">
            {targetColor.name}
          </h1>
        </div>
      )}

      {/* Step 4: "Start Creating" Button */}
      {step === 4 && (
        <div className="w-full flex justify-center pt-4 transition-all duration-500 ease-out animate-fade-in">
          <button
            onClick={(e) => {
              e.stopPropagation(); // Prevent triggering handleScreenTap
              handleStartCreating();
            }}
            className="group flex w-full max-w-sm items-center justify-center gap-3 rounded-full bg-white py-4 px-8 text-base font-bold text-neutral-950 shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95"
          >
            <span>Start Creating</span>
            <ArrowRight className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-1" />
          </button>
        </div>
      )}
    </div>
  );
}
