"use client";

import React, { useState, useEffect, Suspense } from "react";
import Image from "next/image";
import { useSearchParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseBrowser";
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    // PKCE flow: Supabase sends token_hash + type=recovery as query params
    const token_hash = searchParams.get("token_hash");
    const type = searchParams.get("type");

    if (token_hash && type === "recovery") {
      supabase.auth
        .verifyOtp({ token_hash, type: "recovery" })
        .then(({ error }) => {
          if (error) {
            setError(
              "This reset link has expired or has already been used. Please request a new one."
            );
          } else {
            setSessionReady(true);
          }
          setVerifying(false);
        });
      return;
    }

    // Implicit / older flow: listen for PASSWORD_RECOVERY auth event
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "PASSWORD_RECOVERY") {
          setSessionReady(true);
          setVerifying(false);
        }
      }
    );

    // If neither, just stop verifying (they landed here directly)
    const timeout = setTimeout(() => {
      setVerifying(false);
    }, 2000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setError("Could not update password. Please try again.");
    } else {
      setSuccess(true);
      setTimeout(() => router.push("/admin"), 2500);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-[#F4EFEA] flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-8">
          <div className="relative w-16 h-16 mb-4">
            <Image
              src="/images/logo-transparent.png"
              alt="Rii Amor"
              fill
              sizes="64px"
              className="object-contain"
              priority
            />
          </div>
          <h1 className="font-serif text-lg uppercase tracking-widest font-semibold text-[#1E1B18]">
            ATELIER STUDIO
          </h1>
          <p className="text-[10px] tracking-[0.25em] uppercase text-[#8C7A6B] mt-1">
            Reset Your Password
          </p>
        </div>

        <div className="bg-[#FAF7F2] rounded-2xl p-8 border border-[#2C2621]/15 shadow-sm">
          {/* Verifying link */}
          {verifying && (
            <div className="flex flex-col items-center gap-3 py-4">
              <Loader2 className="w-5 h-5 animate-spin text-[#8C7A6B]" />
              <p className="text-[10px] tracking-wider uppercase text-[#8C7A6B]">
                Verifying reset link…
              </p>
            </div>
          )}

          {/* Invalid / expired link */}
          {!verifying && !sessionReady && !error && (
            <div className="text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-[#992222] mx-auto" />
              <p className="text-xs text-[#1E1B18]">
                This link is invalid or has expired.
              </p>
              <p className="text-[10px] text-[#8C7A6B] tracking-wider uppercase">
                Please request a new password reset link.
              </p>
            </div>
          )}

          {/* Error state */}
          {!verifying && error && !success && (
            <div className="text-center space-y-3">
              <AlertCircle className="w-8 h-8 text-[#992222] mx-auto" />
              <p className="text-xs text-[#992222]">{error}</p>
            </div>
          )}

          {/* Success state */}
          {success && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 className="w-8 h-8 text-[#2A4D33]" />
              <p className="text-xs text-[#1E1B18] font-semibold">
                Password updated!
              </p>
              <p className="text-[10px] text-[#8C7A6B] tracking-wider uppercase">
                Taking you to the studio…
              </p>
              <Loader2 className="w-4 h-4 animate-spin text-[#8C7A6B]" />
            </div>
          )}

          {/* Set new password form */}
          {!verifying && sessionReady && !success && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase text-[#8C7A6B] font-semibold block mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoFocus
                    autoComplete="new-password"
                    placeholder="Min. 8 characters"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setError("");
                    }}
                    className="w-full bg-[#EDE5DC]/60 border border-[#2C2621]/20 focus:border-[#1E1B18] rounded-xl px-4 py-3 text-sm text-[#1E1B18] placeholder:text-[#C5B5A1] focus:outline-none transition-colors pr-14"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8C7A6B] hover:text-[#1E1B18] text-[10px] uppercase tracking-wider"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[10px] tracking-[0.2em] uppercase text-[#8C7A6B] font-semibold block mb-1.5">
                  Confirm Password
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError("");
                  }}
                  className={`w-full bg-[#EDE5DC]/60 border rounded-xl px-4 py-3 text-sm text-[#1E1B18] placeholder:text-[#C5B5A1] focus:outline-none transition-colors ${
                    error
                      ? "border-[#992222] bg-red-50"
                      : "border-[#2C2621]/20 focus:border-[#1E1B18]"
                  }`}
                />
                {error && (
                  <p className="text-[10px] text-[#992222] mt-1.5 tracking-wider uppercase flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" />
                    {error}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-[#1E1B18] hover:bg-[#8C6D46] disabled:opacity-60 text-[#FAF7F2] rounded-full text-[10px] tracking-[0.25em] uppercase font-semibold transition-all shadow-sm flex items-center justify-center gap-2"
              >
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                SET NEW PASSWORD
              </button>
            </form>
          )}

          <p className="text-center text-[9px] text-[#8C7A6B] tracking-wider mt-5 uppercase">
            Rii Amor · Private Access
          </p>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4EFEA] flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#8C7A6B]" />
        </div>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
