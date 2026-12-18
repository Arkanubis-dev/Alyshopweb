"use client";

import { useState } from "react";
import { Loader2, AlertCircle, Mail, Lock } from "lucide-react";
import {
  signInWithGoogleForStore,
  signInWithPasswordForStore,
} from "@/lib/customer-auth";

interface GoogleLoginButtonProps {
  nextPath?: string;
  label?: string;
  className?: string;
}

export function GoogleLoginButton({
  nextPath = "/checkout",
  label = "Continuar con Google",
  className = "",
}: GoogleLoginButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    setError(null);
    const result = await signInWithGoogleForStore(nextPath);
    if (!result.ok) {
      setError(result.error || "No se pudo iniciar sesión con Google.");
      setIsLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailLoading(true);
    setError(null);

    const res = await signInWithPasswordForStore(email, password);
    if (res.ok) {
      const safeNext =
        nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/checkout";
      window.location.assign(safeNext);
      return;
    }

    setError(res.error || "No se pudo iniciar sesión.");
    setEmailLoading(false);
  };

  return (
    <div className="space-y-2.5 w-full">
      <button
        type="button"
        onClick={handleClick}
        disabled={isLoading || emailLoading}
        className={`w-full py-3.5 px-5 rounded-2xl bg-white hover:bg-[#FAF5FB] border-2 border-[#E4D5E8] hover:border-[#F472A8] text-[#2E2A3B] font-bold text-sm flex items-center justify-center gap-3 shadow-xs transition-all active:scale-98 disabled:opacity-70 cursor-pointer ${className}`}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin text-[#6D4BB8]" />
            <span>Conectando con Google...</span>
          </>
        ) : (
          <>
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>{label}</span>
          </>
        )}
      </button>

      <div className="text-center">
        <button
          type="button"
          onClick={() => {
            setShowEmailLogin((prev) => !prev);
            setError(null);
          }}
          className="text-[11px] font-medium text-[#7A7590] hover:text-[#6D4BB8] underline cursor-pointer"
        >
          {showEmailLogin
            ? "Ocultar acceso con correo"
            : "¿Acceso con correo de prueba?"}
        </button>
      </div>

      {showEmailLogin && (
        <form
          onSubmit={handlePasswordSubmit}
          className="p-3.5 rounded-2xl bg-[#FAF5FB] border border-[#E4D5E8] space-y-2.5 text-left"
        >
          <div className="relative">
            <Mail className="w-3.5 h-3.5 text-[#7A7590] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Correo de prueba"
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white border border-[#F0E8F2] focus:outline-none focus:border-[#6D4BB8]"
            />
          </div>
          <div className="relative">
            <Lock className="w-3.5 h-3.5 text-[#7A7590] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Contraseña"
              className="w-full pl-8 pr-3 py-2 text-xs rounded-xl bg-white border border-[#F0E8F2] focus:outline-none focus:border-[#6D4BB8]"
            />
          </div>
          <button
            type="submit"
            disabled={emailLoading}
            className="w-full py-2 rounded-xl bg-[#31104C] hover:bg-[#46186C] text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-70 cursor-pointer"
          >
            {emailLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Entrar con correo</span>
          </button>
        </form>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2 text-left">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
