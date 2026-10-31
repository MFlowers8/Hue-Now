import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export default function SplashScreen() {
  const navigate = useNavigate()

  const handleGetStarted = () => {
    navigate('/login')
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between bg-gradient-to-b from-neutral-900 via-neutral-950 to-black p-8 text-white select-none">
      
      {/* Light Burst */}
      <div className="pointer-events-none absolute z-0 bottom-0 right-0 h-72 w-72 rounded-full bg-amber-100/50 blur-3xl" />
 
      {/* Center: Main Logo Title */}
      <div className="pt-12 flex flex-col items-center justify-center text-center my-auto">
        <h1 className="text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-md">
          HUE<span className="text-neutral-400">&</span>NOW
        </h1>
      </div>

      {/* Bottom Area: Tagline + Get Started Action */}
      <div className="flex items-end justify-between pb-8 z-10">

        {/* Left: Large tagline text */}
        <p className="text-4xl font-semibold text-neutral-200 leading-tight">
          Explore<br />the World<br />in Color
        </p>

        {/* Right: "Get Started" label + Arrow Button stacked */}
        <div className="flex items-center justify-end gap-4">
          <span className="text-2xl font-medium tracking-wide text-neutral-200">
            Get Started
          </span>
          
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

    </div>
  )
}