import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { useNavigate } from 'react-router-dom'

interface LoginForm {
  email: string
  password: string
}
 
export default function LoginPage() {
  const navigate = useNavigate()

  const [formData, setFormData] = useState<LoginForm>({
    email: '',
    password: '',
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const {name, value} = e.target
    setFormData(prev => ({...prev, [name]: value}))
  }

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault() // Prevents page reload
    setError(null)
    setLoading(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      })

      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          setError('Incorrect email or password. Please try again')
        } else if (error.message.includes('Email not confirmed')) {
          setError('Please check your email to confirm your account.')
        } else if (error.message.includes('Too many requests')) {
          setError('Too many attempts. Please wait a moment and try again.')
        } else {
          setError('Something went wrong. Please try again.')
        }
      }
    }catch (err) {
      setError('Something went wrong. Please try again')
    } finally {
      setLoading(false)
    }

  }


  return (
    // Background
    <div className="relative flex min-h-screen w-full flex-col justify-between bg-gradient-to-b from-neutral-900 via-neutral-950 to-black p-8 text-white select-none">
      {/* On the screen */}
      <div className="pt-12 flex flex-col items-center justify-center text-center my-auto">
        <h1 className="text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-md pb-7">
          Login
        </h1>

        <form onSubmit={handleSubmit} className='flex flex-col gap-4'>
          <input
            type="email"
            name="email" // Must match interface key
            value={formData.email}
            onChange={handleChange}
            placeholder="Email"
            required
          className="rounded-lg bg-neutral-800 px-4 py-3 text-white placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-white/20"
          />

          <input
            type="password"
            name="password" // Must match interface key
            value={formData.password}
            onChange={handleChange}
            placeholder="Password"
            required
            className="rounded-lg bg-neutral-800 px-4 py-3 text-white placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-white/20"
          />

          {error && (
            <p className='text-sm text-red-400 text-center'>{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="rounded-full bg-white py-3 font-bold text-neutral-950 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Logging in...' : "Log In"}
          </button>

          <p className="text-center text-sm text-neutral-400">
            Don't have an account?{' '}
            <button
              type="button"
              onClick={() => navigate('/signup')}
              className="text-white font-semibold underline underline-offset-2"
            >
              Sign Up
            </button>
          </p>


        </form>


      </div>
    
    </div>
  )
}