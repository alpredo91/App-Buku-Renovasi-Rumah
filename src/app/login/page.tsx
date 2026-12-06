'use client';

import { useActionState, useState } from 'react';
import { Home, Eye, EyeOff, Lock, User, LogIn } from 'lucide-react';
import { loginAction, type LoginState } from '@/app/actions/auth';

const INITIAL_STATE: LoginState = {};

export default function LoginPage() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE
  );
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg p-6 sm:p-8 space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/20">
            <Home className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-slate-900">
              Buku Renovasi Rumah
            </h1>
            <p className="text-base text-slate-600 mt-1">
              Masuk untuk mencatat kas, anggaran &amp; catatan lapangan
            </p>
          </div>
        </div>

        {state.error && (
          <div
            role="alert"
            className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold text-center"
          >
            {state.error}
          </div>
        )}

        <form action={formAction} className="space-y-4">
          <div>
            <label
              htmlFor="username"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <User className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                required
                placeholder="Contoh: umum atau admin"
                className="w-full min-h-[52px] pl-12 pr-4 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 outline-none text-base font-medium"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-bold text-slate-700 mb-1.5"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                placeholder="Masukkan kata sandi"
                className="w-full min-h-[52px] pl-12 pr-12 rounded-2xl border border-slate-300 bg-slate-50 focus:bg-white focus:border-emerald-500 focus:ring-4 focus:ring-emerald-100 outline-none text-base font-medium"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword
                    ? 'Sembunyikan kata sandi'
                    : 'Tampilkan kata sandi'
                }
                className="w-11 h-11 absolute right-1.5 top-1/2 -translate-y-1/2 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100"
              >
                {showPassword ? (
                  <EyeOff className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full min-h-[56px] rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 active:scale-[0.98] text-white font-bold text-lg flex items-center justify-center gap-2.5 shadow-md shadow-emerald-600/20 transition cursor-pointer"
          >
            <LogIn className="w-5 h-5" />
            <span>{isPending ? 'Sedang Masuk...' : 'Masuk ke Aplikasi'}</span>
          </button>
        </form>

        <p className="text-xs text-center text-slate-500 leading-relaxed">
          Akun <strong>Umum</strong> tetap aktif selama 30 hari di HP Anda agar
          praktis dipakai di lapangan.
        </p>
      </div>
    </div>
  );
}
