import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

export default function GridPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-neutral-950 text-white flex items-center justify-center">
      <button
        onClick={() => navigate("/home")}
        aria-label="Back to Home"
        className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-all active:scale-95"
      >
        <ArrowLeft className="h-5 w-5" />
      </button>
      Grid Page
    </div>
  );
}
