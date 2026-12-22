import { useLanguage } from "../i18n/context";
import { useState } from "react";
import { authConfigured, supabase } from "../lib/supabase";
import StudioIcon from "../components/StudioIcon";
import manifest from "../data/banks/manifest.json";
import certifications from "../data/certifications.json";
import blueprintArt from "../assets/studio-edtech-hero.jpg";

const BANK_LEDGER = [
  { key: "ccp", idCount: manifest["ccp-id"].count, enCount: manifest["ccp-en"].count },
  { key: "saa", idCount: manifest["saa-id"].count, enCount: manifest["saa-en"].count },
  { key: "gcp-ace", idCount: manifest["gcp-ace-id"].count, enCount: manifest["gcp-ace-en"].count },
  { key: "ccna", idCount: manifest["ccna-id"].count, enCount: manifest["ccna-en"].count },
] as const;

const TOTAL_ITEMS = BANK_LEDGER.reduce((sum, r) => sum + r.idCount + r.enCount, 0);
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
          <span className="brand-mark" aria-hidden="true">
            <StudioIcon name="layers" />
          </span>
          <strong>Exam Studio</strong>
        </div>
        <h1>
          {t("Latihan terarah.")} <br /> {t("Ujian lebih siap.")}
        </h1>
        <p>
          {t(
            "Latih konsep, evaluasi keputusan, dan ulangi materi yang perlu Anda kuasai.",
          )}
        </p>
        <div className="auth-cta-stack">
          <button
            className="primary quick-start"
            onClick={guestLink ? onGuest : onQuick}
          >
            <span>
              {guestLink
                ? t("Coba latihan sebagai tamu")
                : t("Coba 10 soal tanpa akun")}
            </span>
            <span className="btn-arrow-circle" aria-hidden="true">
              <StudioIcon name="arrow" />
            </span>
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
        <div className="bank-ledger" aria-label="Ringkasan bank soal">
          <div className="bank-ledger-head">
            <span>TRACK</span>
            <span>ID / EN</span>
            <span>DURATION</span>
          </div>
          {BANK_LEDGER.map(({ key, idCount, enCount }) => {
            const meta = certifications[key];
            return (
              <div className="bank-ledger-row" key={key}>
                <span className="ledger-code">
                  <span className="ledger-dot" data-provider={meta.provider} />
                  {meta.code}
                </span>
                <span className="ledger-num">
                  {idCount} / {enCount}
                </span>
                <span className="ledger-num">{meta.minutes}m</span>
              </div>
            );
          })}
        </div>
      </div>
      <section className="panel auth-panel" id="account-login" tabIndex={-1}>
        <div className="auth-art-frame" aria-hidden="true">
          <img
            src={blueprintArt}
            alt=""
            className="auth-art-img"
            width={1024}
            height={576}
          />
          <div className="auth-art-caption">
            <span>{TOTAL_ITEMS.toLocaleString("id-ID")} soal terlokalisasi</span>
            <span>ID · EN</span>
          </div>
        </div>
        <div className="auth-form-body">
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
        </div>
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
