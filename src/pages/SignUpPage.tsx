import { useState } from "react";
import { supabase } from "../lib/supabaseClient";
import { useNavigate } from "react-router-dom";

interface SignUpForm {
  name: string;
  username: string;
  email: string;
  password: string;
}

interface PasswordRules {
  minLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
}

const checkPasswordRules = (password: string): PasswordRules => ({
  minLength: password.length >= 8,
  hasUppercase: /[A-Z]/.test(password),
  hasLowercase: /[a-z]/.test(password),
  hasNumber: /[0-9]/.test(password),
  hasSpecialChar: /[!@#$%^&*(),.?":{}|<>]/.test(password),
});

const isPasswordValid = (rules: PasswordRules): boolean =>
  Object.values(rules).every(Boolean);

function RuleItem({ met, label }: { met: boolean; label: string }) {
  return (
    <p
      className={`text-xs flex items-center gap-1.5 transition-colors duration-200
      ${met ? "text-green-400" : "text-neutral-500"}
    `}
    >
      <span>{met ? "✓" : "○"}</span>
      {label}
    </p>
  );
}

export default function SignUpPage() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState<SignUpForm>({
    name: "",
    username: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");

  const [passwordRules, setPasswordRules] = useState<PasswordRules>({
    minLength: false,
    hasUppercase: false,
    hasLowercase: false,
    hasNumber: false,
    hasSpecialChar: false,
  });
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const checkUsername = async (username: string) => {
    // Don't check if too short
    if (username.length < 3) {
      setUsernameStatus("idle");
      return;
    }

    setUsernameStatus("checking");

    const { data } = await supabase
      .from("profiles")
      .select("username")
      .eq("username", username)
      .single();

    // If data exists, username is already taken
    setUsernameStatus(data ? "taken" : "available");
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    // Trigger username check as user types
    if (name === "username") {
      checkUsername(value);
    }

    if (name === "password") {
      setPasswordTouched(true);
      setPasswordRules(checkPasswordRules(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (usernameStatus === "taken") {
      setError("Please choose a different username.");
      return;
    }

    if (!isPasswordValid(passwordRules)) {
      setError("Please make sure your password meets all requirements.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            name: formData.name,
            username: formData.username,
          },
          emailRedirectTo: `${import.meta.env.VITE_APP_URL}/`, // ← backtick!
        },
      });

      if (error) {
        if (error.message.includes("User already registerd")) {
          setError(
            "An account with this email alrady exists. Try logging in instead.",
          );
        } else if (error.message.includes("Password should be at least")) {
          setError("Password is too short. Please use at least 8 characters.");
        } else if (error.message.includes("Unable to validate email adress")) {
          setError("Please enter a valid email address");
        } else if (error.message.includes("Email rate limit exceeded")) {
          setError(
            "Too many signup attempts. Please wait a moment and try again.",
          );
        } else if (error.message.includes("Signup is disabled")) {
          setError("Signups are currently disabled. Please try again later.");
        } else {
          console.log(error.message);
          setError("Something went wrong. Please try again later.");
        }
      } else {
        setSubmitted(true);
      }
    } catch (err) {
      setError("Something went wrong. Please try again");
    } finally {
      setLoading(false);
    }
  };

  return (
    // Background
    <div className="relative flex min-h-screen w-full flex-col justify-between bg-gradient-to-b from-neutral-900 via-neutral-950 to-black p-8 text-white select-none">
      {/* On the screen */}
      <div className="pt-12 flex flex-col items-center justify-center text-center my-auto">
        {/* After Submit Signup form */}
        {submitted ? (
          <div className="flex flex-col items-center justify-center text-center gap-6 px-4">
            <div className="text-5xl">📬</div>
            <h2 className="text-2xl font-bold text-white">Check Your Email</h2>
            <p className="text-neutral-400 text-sm leading-relaxed max-w-xs">
              We sent a confirmation link to{" "}
              <span className="text-white font-medium">{formData.email}</span>.
              <br />
              <br />
              Click the link in your email to activate your account and start
              exploring color.
            </p>
            <p className="text-xs text-neutral-600">
              Didn't get it? Check your spam folder.
            </p>
            <button
              onClick={() => navigate("/login")}
              className="rounded-full bg-white px-8 py-3 font-bold text-neutral-950 transition-all hover:scale-105 active:scale-95"
            >
              Back to Login
            </button>
          </div>
        ) : (
          // If not submitted
          // Wrapper element without having to add another div element
          <>
            {/* Normal Signup page */}
            <h1 className="text-5xl md:text-6xl font-black tracking-tight text-white drop-shadow-md pb-7">
              Sign Up
            </h1>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* Name */}
              <input
                type="text"
                name="name" // Must match interface key
                value={formData.name}
                onChange={handleChange}
                placeholder="Name"
                required
                className="rounded-lg bg-neutral-800 px-4 py-3 text-white placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-white/20"
              />

              {/* Username */}
              <input
                type="text"
                name="username" // Must match interface key
                value={formData.username}
                onChange={handleChange}
                placeholder="Username"
                required
                className={`rounded-lg bg-neutral-800 px-4 py-3 text-white placeholder:text-neutral-500 outline-none focus:ring-2 transition-all
                  ${usernameStatus === "available" ? "focus:ring-green-400/40 ring-1 ring-green-400/40" : ""}
                  ${usernameStatus === "taken" ? "focus:ring-red-400/40 ring-1 ring-red-400/40" : ""}
                  ${usernameStatus === "checking" || usernameStatus === "idle" ? "focus:ring-white/20" : ""}
                `}
              />

              {/* Username status feedback */}
              {usernameStatus === "checking" && (
                <p className="text-xs text-neutral-400 -mt-2 text-left pl-1">
                  Checking username...
                </p>
              )}
              {usernameStatus === "available" && (
                <p className="text-xs text-green-400 -mt-2 text-left pl-1">
                  ✓ Username is available
                </p>
              )}
              {usernameStatus === "taken" && (
                <p className="text-xs text-red-400 -mt-2 text-left pl-1">
                  ✗ Username is already taken
                </p>
              )}

              {/* Email */}
              <input
                type="email"
                name="email" // Must match interface key
                value={formData.email}
                onChange={handleChange}
                placeholder="Email"
                required
                className="rounded-lg bg-neutral-800 px-4 py-3 text-white placeholder:text-neutral-500 outline-none focus:ring-2 focus:ring-white/20"
              />

              {/* Password */}
              <input
                type="password"
                name="password" // Must match interface key
                value={formData.password}
                onChange={handleChange}
                placeholder="Password"
                required
                className={`rounded-lg bg-neutral-800 px-4 py-3 text-white placeholder:text-neutral-500 outline-none focus:ring-2 transition-all
                  ${
                    passwordTouched && isPasswordValid(passwordRules)
                      ? "ring-1 ring-green-400/40 focus:ring-green-400/40"
                      : passwordTouched
                        ? "ring-1 ring-red-400/40 focus:ring-red-400/40"
                        : "focus:ring-white/20"
                  }
                `}
              />

              {/* Password Rules Checklist — only shows after user starts typing */}
              {passwordTouched && (
                <div className="flex flex-col gap-1 -mt-2 pl-1 text-left">
                  <RuleItem
                    met={passwordRules.minLength}
                    label="At least 8 characters"
                  />
                  <RuleItem
                    met={passwordRules.hasUppercase}
                    label="One uppercase letter (A-Z)"
                  />
                  <RuleItem
                    met={passwordRules.hasLowercase}
                    label="One lowercase letter (a-z)"
                  />
                  <RuleItem
                    met={passwordRules.hasNumber}
                    label="One number (0-9)"
                  />
                  <RuleItem
                    met={passwordRules.hasSpecialChar}
                    label="One special character (!@#$...)"
                  />
                </div>
              )}

              {error && (
                <p className="text-sm text-red-400 text-center">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="rounded-full bg-white py-3 font-bold text-neutral-950 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
              >
                {loading ? "Signing Up..." : "Sign Up"}
              </button>

              <p className="text-center text-sm text-neutral-400">
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="text-white font-semibold underline underline-offset-2"
                >
                  Login
                </button>
              </p>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
