import { useLanguage } from "../i18n/context";
import { defaults, useLearning, type LearningData } from "../learning/context";

type Reading = LearningData["reading"];

export default function ReadingSettings({
  collapsible = false,
}: {
  collapsible?: boolean;
}) {
  const { t } = useLanguage();
  const {
    data: { reading },
    update,
    error,
  } = useLearning();
  function save(change: Partial<Reading>) {
    update((d) => ({ ...d, reading: { ...d.reading, ...change } }));
  }
  function toggle(label: string, checked: boolean, change: Partial<Reading>) {
    return (
      <label className="check-label">
        <input
          type="checkbox"
          checked={checked}
          onChange={() => save(change)}
        />
        {label}
      </label>
    );
  }
  const controls = (
    <div className="reading-controls">
      <label>
        {t("Ukuran teks")}
        <select
          aria-label={t("Ukuran teks")}
          value={reading.size}
          onChange={({ target: { value } }) =>
            save({ size: value === "auto" ? "auto" : Number(value) })
          }
        >
          <option value="auto">{t("Otomatis")}</option>
          {[16, 18, 20].map((n) => (
            <option key={n} value={n}>
              {n} px
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("Jarak baris")}
        <select
          aria-label={t("Jarak baris")}
          value={reading.spacing}
          onChange={(e) =>
            save({ spacing: e.target.value as Reading["spacing"] })
          }
        >
          <option value="compact">{t("Rapat")}</option>
          <option value="normal">{t("Normal")}</option>
          <option value="relaxed">{t("Renggang")}</option>
        </select>
      </label>
      <fieldset>
        <legend>{t("Tema (awal: terang)")}</legend>
        {toggle(t("Mode kertas"), reading.theme === "paper", {
          theme: reading.theme === "paper" ? "light" : "paper",
        })}
        {toggle(t("Mode gelap"), reading.theme === "dark", {
          theme: reading.theme === "dark" ? "light" : "dark",
        })}
      </fieldset>
      <fieldset>
        <legend>{t("Lebar bacaan (awal: standar)")}</legend>
        {toggle(t("Bacaan sempit"), reading.width === "narrow", {
          width: reading.width === "narrow" ? "normal" : "narrow",
        })}
        {toggle(t("Bacaan lebar"), reading.width === "wide", {
          width: reading.width === "wide" ? "normal" : "wide",
        })}
      </fieldset>
      {toggle(t("Sembunyikan waktu"), !!reading.hideTimer, {
        hideTimer: !reading.hideTimer,
      })}
      {toggle(t("Pintasan papan ketik"), reading.shortcuts !== false, {
        shortcuts: reading.shortcuts === false,
      })}
      <button type="button" onClick={() => save(defaults.reading)}>
        {t("Atur ulang bacaan")}
      </button>
      {error && <p role="alert">{t(error)}</p>}
    </div>
  );
  return collapsible ? (
    <details className="reading-settings">
      <summary>{t("Pengaturan baca")}</summary>
      {controls}
    </details>
  ) : (
    <div className="reading-settings">{controls}</div>
  );
}
