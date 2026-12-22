import { useLanguage } from "../i18n/context";
import { useState } from "react";
import { authConfigured, supabase } from "../lib/supabase";
import StudioIcon from "../components/StudioIcon";
export default function Auth({
  onGuest,
  onQuick,
  onBanks,
}: {
  onGuest: () => void;
  onQuick: () => void;
  onBanks: () => void;
}) {
  const { t } = useLanguage();
  const guestLink = /^#(history|study|result|banks)(\/|$)/.test(location.hash);
  const [mode, setMode] = useState<"login" | "register" | "reset">("login");
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget),
      email = String(data.get("email")),
      password = String(data.get("password") || "");
    try {
      if (!authConfigured)
        throw new Error(
          "Login belum dikonfigurasi. Anda tetap dapat mencoba latihan sebagai tamu.",
        );
      if (mode === "reset") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/#auth`,
        });
        if (error) throw error;
        setMessage(
          "Jika akun tersedia, tautan pemulihan akan dikirim ke email Anda.",
        );
      } else if (mode === "register") {
        if (password !== data.get("confirm"))
          throw new Error("Konfirmasi password tidak sama.");
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name: String(data.get("name")) } },
        });
        if (error) throw error;
        setMessage(
          "Pendaftaran berhasil. Periksa email untuk verifikasi akun.",
        );
        setMode("login");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error)
          throw new Error(
            error.message === "Invalid login credentials"
              ? "Email atau password salah."
              : error.message,
          );
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Permintaan gagal.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-shell">
      <div className="auth-intro">
        <div className="auth-wordmark">
          <span className="brand-mark">
            <StudioIcon name="layers" />
          </span>
          <strong>Exam Studio</strong>
        </div>
        <span className="eyebrow">AWS · GOOGLE CLOUD · CISCO</span>
        <h1>
          {" "}
          {t("Latihan terarah.")} <br /> {t("Ujian lebih siap.")}{" "}
        </h1>
        <p>
          {" "}
          {t(
            "Latih konsep, evaluasi keputusan, dan ulangi materi yang perlu Anda kuasai.",
          )}{" "}
        </p>
        <div className="auth-facts">
          <span>
            <StudioIcon name="study" />
            CLF-C02 · SAA-C03 · Google Cloud ACE · CCNA 200-301
          </span>
          <span>
            <StudioIcon name="layers" />
            {t("Bahasa Indonesia & English")}
          </span>
          <span>
            <StudioIcon name="check" />
            {t("Progres tersimpan otomatis")}
          </span>
        </div>
        <div className="auth-cta-stack">
          <button
            className="primary quick-start"
            onClick={guestLink ? onGuest : onQuick}
          >
            {guestLink
              ? t("Coba latihan sebagai tamu")
              : t("Coba 10 soal tanpa akun")}
            <StudioIcon name="arrow" />
          </button>
          <div className="auth-secondary-actions">
            <a className="button auth-class-entry" href="#live">
              {t("Gabung ujian kelas")}
            </a>
            <button onClick={onBanks}>{t("Jelajahi bank soal")}</button>
            <button
              className="text-button"
              onClick={() => {
                setMode("login");
                document.getElementById("account-login")?.focus();
              }}
            >
              {t("Masuk akun")}
            </button>
          </div>
        </div>
        <small>
          {t(
            "Pilih jalur Anda, lalu mulai diagnostik singkat. Progres tersimpan di browser ini.",
          )}
        </small>
      </div>
      <section className="panel auth-panel" id="account-login" tabIndex={-1}>
        <h2>
          {mode === "register"
            ? t("Buat akun")
            : mode === "reset"
              ? t("Pulihkan akun")
              : t("Selamat datang kembali")}
        </h2>
        <p>{t("Gunakan akun untuk menyinkronkan progres antarperangkat.")}</p>
        <form onSubmit={submit}>
          {mode === "register" && (
            <label>
              {" "}
              {t("Nama lengkap")}{" "}
              <input name="name" autoComplete="name" required minLength={2} />
            </label>
          )}
          <label>
            {" "}
            {t("Email")}{" "}
            <input name="email" type="email" autoComplete="email" required />
          </label>
          {mode !== "reset" && (
            <label>
              {" "}
              {t("Password")}{" "}
              <input
                name="password"
                type="password"
                minLength={mode === "register" ? 8 : 1}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                required
              />
            </label>
          )}
          {mode === "register" && (
            <label>
              {" "}
              {t("Konfirmasi password")}{" "}
              <input
                name="confirm"
                type="password"
                autoComplete="new-password"
                required
              />
            </label>
          )}
          {message && (
            <p role="status" className="notice">
              {t(message)}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy
              ? t("Memproses…")
              : mode === "register"
                ? t("Daftar")
                : mode === "reset"
                  ? t("Kirim tautan")
                  : t("Masuk")}
          </button>
        </form>
        <div className="auth-links">
          <button
            className="text-button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setMessage("");
            }}
          >
            {mode === "login" ? t("Buat akun baru") : t("Kembali ke login")}
          </button>
          {mode === "login" && (
            <button className="text-button" onClick={() => setMode("reset")}>
              {" "}
              {t("Lupa password?")}{" "}
            </button>
          )}
        </div>
        <hr />
        <small>{t("Progres tamu tersimpan di browser ini.")}</small>
      </section>
      <p className="independent-note">
        {" "}
        {t(
          "Platform latihan independen. Hasil latihan bukan skor sertifikasi resmi.",
        )}{" "}
      </p>
    </main>
  );
}
