import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export default function SplashScreen() {
  const navigate = useNavigate()

  const handleGetStarted = () => {
    navigate('/login')
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between bg-gradient-to-b from-neutral-900 via-neutral-950 to-black p-8 text-white select-none">
      
      {/* Top spacing / subtle decorative glow */}
      <div className="pt-12">
        <span className="text-xs uppercase tracking-widest text-neutral-500 font-medium">
          Daily Color Challenge
        </span>
      </div>

      {/* Center: Main Logo Title */}
      <div className="flex flex-col items-center justify-center text-center my-auto">
        <h1 className="text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-md">
          HUE<span className="text-neutral-400">&</span>NOW
        </h1>
        <p className="mt-3 text-sm text-neutral-400 tracking-wide font-light">
          A new color every day. Six photos to capture it.
        </p>
      </div>

      {/* Bottom Area: Tagline + Get Started Action */}
      <div className="flex items-end justify-between pb-8">
        <div className="flex flex-col space-y-1">
          <p className="text-sm font-medium text-neutral-400">
            Explore the World in Color
          </p>
          <span className="text-2xl font-bold tracking-tight text-white">
            Get Started
          </span>
        </div>

        {/* Circular Action Button with Arrow */}
        <button
          onClick={handleGetStarted}
          aria-label="Get Started"
          className="group flex h-14 w-14 items-center justify-center rounded-full bg-white text-neutral-950 transition-all duration-300 hover:scale-105 active:scale-95 shadow-lg shadow-white/10"
        >
          <ArrowRight className="h-6 w-6 transition-transform duration-300 group-hover:translate-x-0.5" />
        </button>
      </div>

    </div>
  )
}