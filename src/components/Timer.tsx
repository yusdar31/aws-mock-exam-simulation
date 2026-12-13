import { useLanguage } from "../i18n/context";
import { useEffect, useRef, useState } from "react";
import { formatTime } from "../lib/exam";
export default function Timer({
  deadline,
  concealed,
  onExpire,
}: {
  deadline: number | null;
  concealed?: boolean;
  onExpire: () => void;
}) {
  const { t } = useLanguage();
  const [now, setNow] = useState(() => Date.now());
  const callback = useRef(onExpire);
  useEffect(() => {
    callback.current = onExpire;
  }, [onExpire]);
  useEffect(() => {
    if (deadline === null) return;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      if (time >= deadline) callback.current();
    };
    tick();
    const interval = setInterval(tick, 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [deadline]);
  const remaining =
    deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
  return (
    <>
      <span
        role="timer"
        aria-live="off"
        className={`timer${concealed ? " sr-only" : ""} ${remaining !== null && remaining < 300 ? "warning" : ""}`}
        aria-label={t("Waktu tersisa {time}", {
          time: remaining === null ? t("Tanpa batas") : formatTime(remaining),
        })}
      >
        {remaining === null ? t("Tanpa batas") : formatTime(remaining)}
      </span>
      <span className="sr-only" role="status">
        {remaining !== null && remaining <= 60
          ? t("Waktu tersisa satu menit atau kurang.")
          : remaining !== null && remaining <= 300
            ? t("Waktu tersisa lima menit atau kurang.")
            : ""}
      </span>
    </>
  );
}
