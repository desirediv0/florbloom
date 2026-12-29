"use client";

import type React from "react";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Loader2, Eye, EyeOff } from "lucide-react";
import { DarkGradientBg } from "@/components/ui/elegant-dark-pattern";

export default function LoginPage() {
  const { login, isAuthenticated, isLoading, error } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim()) {
      setFormError("Email is required");
      return;
    }
    if (!password) {
      setFormError("Password is required");
      return;
    }

    try {
      setIsSubmitting(true);
      await login(email, password);
    } catch (error: any) {
      console.error("Login error:", error);
      setFormError(error.message || "Failed to login. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DarkGradientBg>
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md space-y-8 relative z-10 rounded-md border border-white/10 bg-black/40 p-8 backdrop-blur-sm">
          {/* Brand Mark */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="block h-px w-6 bg-[#B8976A]" />
              <span className="text-[9px] uppercase tracking-[0.4em] text-white/40 font-light">
                Admin Access
              </span>
            </div>
            <h1 className="text-4xl lg:text-5xl font-['Playfair_Display'] text-white leading-tight tracking-tight">
              YOUR BRAND
            </h1>
            <p className="text-[13px] text-white/40 font-light leading-relaxed">
              Enter your credentials to manage your premium collections, orders, and clientele.
            </p>
          </div>

          {/* Error Display */}
          {(error || formError) && (
            <div className="rounded bg-red-500/10 border border-red-500/20 p-4">
              <p className="text-[13px] text-red-400 font-light text-center">
                {formError || error}
              </p>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="block text-[11px] uppercase tracking-[0.15em] text-white/50 font-light"
              >
                Email Address
              </label>
              <div className="relative">
                <input
                  id="email"
                  type="email"
                  placeholder="admin@yourdomain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  disabled={isSubmitting}
                  required
                  className={`w-full h-12 px-4 bg-white/[0.03] border text-white placeholder-white/20 text-[14px] font-light
                    transition-all duration-300 rounded-[3px]
                    ${focusedField === "email"
                      ? "border-[#B8976A]/50 shadow-[0_0_0_1px_rgba(184,151,106,0.1)]"
                      : "border-white/10 hover:border-white/20"
                    }
                    focus:outline-none
                    disabled:opacity-40 disabled:cursor-not-allowed`}
                />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <label
                htmlFor="password"
                className="block text-[11px] uppercase tracking-[0.15em] text-white/50 font-light"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  disabled={isSubmitting}
                  required
                  className={`w-full h-12 px-4 pr-20 bg-white/[0.03] border text-white placeholder-white/20 text-[14px] font-light
                    transition-all duration-300 rounded-[3px]
                    ${focusedField === "password"
                      ? "border-[#B8976A]/50 shadow-[0_0_0_1px_rgba(184,151,106,0.1)]"
                      : "border-white/10 hover:border-white/20"
                    }
                    focus:outline-none
                    disabled:opacity-40 disabled:cursor-not-allowed`}
                />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-white/30 hover:text-white/60 transition-colors p-1"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Login Button */}
            <Button
              type="submit"
              className="w-full h-12 text-[13px] font-light tracking-wide
                bg-[#B8976A] hover:bg-[#B8976A]/90
                text-[#111111] rounded-[3px]
                transition-all duration-300
                disabled:opacity-40 disabled:cursor-not-allowed
                flex items-center justify-center gap-2
                mt-6"
              disabled={isSubmitting || isLoading}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Access Dashboard</span>
              )}
            </Button>
          </form>

          {/* Footer */}
          <div className="pt-6 border-t border-white/5">
            <p className="text-[10px] uppercase tracking-[0.2em] text-white/20 text-center font-light">
              YOUR BRAND — Admin Dashboard
            </p>
          </div>
        </div>
      </div>
    </DarkGradientBg>
  );
}
