import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, LogOut, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../context/AuthContext";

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
      className={`text-xs flex items-center gap-1.5 transition-colors duration-200 ${
        met ? "text-green-400" : "text-neutral-500"
      }`}
    >
      <span>{met ? "✓" : "○"}</span>
      {label}
    </p>
  );
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Form Fields
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [initialUsername, setInitialUsername] = useState("");
  const [email, setEmail] = useState("");
  const [initialEmail, setInitialEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");

  // Validation States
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

  // Feedback Messages
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // ─── 1. Load Current User Data ─────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;

    const loadProfileData = async () => {
      setLoading(true);
      try {
        const { data } = await supabase
          .from("profiles")
          .select("name, username")
          .eq("id", user.id)
          .maybeSingle();

        const currentName = data?.name || user.user_metadata?.name || "";
        const currentUsername =
          data?.username || user.user_metadata?.username || "";
        const currentEmail = user.email || "";

        setName(currentName);
        setUsername(currentUsername);
        setInitialUsername(currentUsername);
        setEmail(currentEmail);
        setInitialEmail(currentEmail);
      } catch (err) {
        console.error("Error loading settings:", err);
      } finally {
        setLoading(false);
      }
    };

    loadProfileData();
  }, [user]);

  // ─── 2. Real-time Username Availability Check ──────────────────────────────
  const handleUsernameChange = async (value: string) => {
    setUsername(value);
    setSuccessMessage(null);
    setErrorMessage(null);

    // If it matches their existing username, no need to check availability
    if (value.trim().toLowerCase() === initialUsername.toLowerCase()) {
      setUsernameStatus("idle");
      return;
    }

    if (value.length < 3) {
      setUsernameStatus("idle");
      return;
    }

    setUsernameStatus("checking");

    try {
      const { data } = await supabase
        .from("profiles")
        .select("username")
        .eq("username", value.trim())
        .maybeSingle();

      setUsernameStatus(data ? "taken" : "available");
    } catch {
      setUsernameStatus("idle");
    }
  };

  // ─── 3. Password Input Change Handler ──────────────────────────────────────
  const handlePasswordChange = (value: string) => {
    setNewPassword(value);
    setPasswordTouched(true);
    setPasswordRules(checkPasswordRules(value));
    setSuccessMessage(null);
    setErrorMessage(null);
  };

  // ─── 4. Save Profile Changes ───────────────────────────────────────────────
  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setErrorMessage(null);
    setSuccessMessage(null);

    // Validation checks
    if (usernameStatus === "taken") {
      setErrorMessage("Please choose a different username.");
      return;
    }

    if (newPassword && !isPasswordValid(passwordRules)) {
      setErrorMessage("New password does not meet all security requirements.");
      return;
    }

    setSaving(true);

    try {
      const updates: {
        email?: string;
        password?: string;
        data?: { name: string; username: string };
      } = {
        data: {
          name: name.trim(),
          username: username.trim(),
        },
      };

      let emailChanged = false;

      // Check if email changed
      if (email.trim().toLowerCase() !== initialEmail.toLowerCase()) {
        updates.email = email.trim();
        emailChanged = true;
      }

      // Check if password changed
      if (newPassword.trim()) {
        updates.password = newPassword.trim();
      }

      // 1. Update Auth attributes (Email, Password, metadata)
      const { error: authError } = await supabase.auth.updateUser(updates);
      if (authError) throw authError;

      // 2. Update `profiles` table
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          name: name.trim(),
          username: username.trim(),
        })
        .eq("id", user.id);

      if (profileError) throw profileError;

      // Update baseline states
      setInitialUsername(username.trim());
      setUsernameStatus("idle");
      setNewPassword("");
      setPasswordTouched(false);

      if (emailChanged) {
        setSuccessMessage(
          "Profile saved! A confirmation email was sent to your new address.",
        );
      } else {
        setSuccessMessage("Profile changes saved successfully!");
      }
    } catch (err: any) {
      console.error("Error updating profile:", err);
      setErrorMessage(
        err.message || "Failed to update profile. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  // ─── 5. Log Out Handler ────────────────────────────────────────────────────
  const handleLogOut = async () => {
    setLoggingOut(true);
    try {
      await supabase.auth.signOut();
      navigate("/splash", { replace: true });
    } catch (err) {
      console.error("Error signing out:", err);
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-950 text-white">
        <div className="animate-pulse text-xs uppercase tracking-widest text-neutral-400">
          Loading Settings...
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full bg-neutral-950 text-white select-none flex flex-col pb-24">
      {/* ── 1. Header ──────────────────────────────────────────────────────── */}
      <header className="flex items-center gap-4 px-6 pt-10 pb-6">
        <button
          onClick={() => navigate("/profile")}
          aria-label="Back to Profile"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition-all active:scale-95 hover:bg-white/15"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-black tracking-tight text-white">
          Edit Profile
        </h1>
      </header>

      {/* ── 2. Profile Edit Form ───────────────────────────────────────────── */}
      <main className="px-6 flex-1 flex flex-col max-w-sm w-full mx-auto">
        <form onSubmit={handleSaveChanges} className="flex flex-col gap-4">
          {/* Status Feedback Messages */}
          {successMessage && (
            <div className="flex items-center gap-2 rounded-xl bg-green-500/10 border border-green-500/20 p-3 text-xs text-green-400">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="flex items-center gap-2 rounded-xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-400">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Name Field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-neutral-400 px-1">
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSuccessMessage(null);
              }}
              placeholder="Your Name"
              required
              className="rounded-xl bg-neutral-900 border border-white/10 px-4 py-3 text-sm text-white placeholder:text-neutral-600 outline-none focus:border-white/30 focus:ring-1 focus:ring-white/30"
            />
          </div>

          {/* Username Field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-neutral-400 px-1">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => handleUsernameChange(e.target.value)}
              placeholder="username"
              required
              className={`rounded-xl bg-neutral-900 border px-4 py-3 text-sm text-white placeholder:text-neutral-600 outline-none transition-all ${
                usernameStatus === "available"
                  ? "border-green-500/50 focus:ring-1 focus:ring-green-400"
                  : usernameStatus === "taken"
                    ? "border-red-500/50 focus:ring-1 focus:ring-red-400"
                    : "border-white/10 focus:border-white/30 focus:ring-1 focus:ring-white/30"
              }`}
            />
            {usernameStatus === "checking" && (
              <p className="text-[11px] text-neutral-400 pl-1">
                Checking username...
              </p>
            )}
            {usernameStatus === "available" && (
              <p className="text-[11px] text-green-400 pl-1">
                ✓ Username is available
              </p>
            )}
            {usernameStatus === "taken" && (
              <p className="text-[11px] text-red-400 pl-1">
                ✗ Username is already taken
              </p>
            )}
          </div>

          {/* Email Field */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-neutral-400 px-1">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setSuccessMessage(null);
              }}
              placeholder="email@example.com"
              required
              className="rounded-xl bg-neutral-900 border border-white/10 px-4 py-3 text-sm text-white placeholder:text-neutral-600 outline-none focus:border-white/30 focus:ring-1 focus:ring-white/30"
            />
          </div>

          {/* New Password Field (Optional) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-neutral-400 px-1">
              New Password{" "}
              <span className="text-[11px] text-neutral-500">
                (Leave blank to keep current)
              </span>
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => handlePasswordChange(e.target.value)}
              placeholder="••••••••"
              className={`rounded-xl bg-neutral-900 border px-4 py-3 text-sm text-white placeholder:text-neutral-600 outline-none transition-all ${
                passwordTouched && newPassword
                  ? isPasswordValid(passwordRules)
                    ? "border-green-500/50"
                    : "border-red-500/50"
                  : "border-white/10 focus:border-white/30 focus:ring-1 focus:ring-white/30"
              }`}
            />

            {/* Password Rules Checklist (only shown if user starts typing a new password) */}
            {passwordTouched && newPassword && (
              <div className="flex flex-col gap-1 mt-1 pl-1 text-left">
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
          </div>

          {/* Save Button */}
          <button
            type="submit"
            disabled={
              saving ||
              usernameStatus === "taken" ||
              usernameStatus === "checking"
            }
            className="mt-2 rounded-full bg-white py-3.5 text-sm font-bold text-neutral-950 transition-all hover:scale-105 active:scale-95 disabled:opacity-50"
          >
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        </form>

        {/* ── 3. Log Out Button ────────────────────────────────────────────── */}
        <div className="mt-10 pt-6 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogOut}
            disabled={loggingOut}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white/10 border border-white/10 py-3.5 text-sm font-bold text-red-400 transition-all hover:bg-red-500/10 hover:border-red-500/20 active:scale-95 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
            <span>{loggingOut ? "Logging Out..." : "Log Out"}</span>
          </button>
        </div>
      </main>
    </div>
  );
}
