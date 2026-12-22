import { useLanguage } from "../i18n/context";
import { useEffect, useRef, useState } from "react";
import type { Session } from "../types";
import { answered, matches } from "../lib/exam";
import Timer from "../components/Timer";
import QuestionReview from "../components/QuestionReview";
import LanguageSelector from "../components/LanguageSelector";
import { CERTIFICATIONS } from "../lib/catalog";
import ReadingSettings from "../components/ReadingSettings";
import { useLearning } from "../learning/context";
import "./exam-session.css";

function splitPrompt(text: string): [string, string | null] {
  const trimmed = text.trim();
  if (trimmed.length < 130) return [trimmed, null];
  const match = trimmed.match(/^(.*?[.!])\s+([^.!?]{8,140}\?)$/);
  if (!match) return [trimmed, null];
  return [match[1], match[2]];
}

export default function Exam({
  session,
  reviewing,
  busy,
  onAnswer,
  onCheck,
  onNavigate,
  onFlag,
  onClear,
  onPause,
  onReview,
  onFinish,
  storageStatus,
}: {
  session: Session;
  reviewing: boolean;
  busy: boolean;
  onAnswer: (option: string) => void;
  onCheck: (value: boolean) => void;
  onNavigate: (index: number) => void;
  onFlag: () => void;
  onClear: () => void;
  onPause: () => void;
  onReview: (value: boolean) => void;
  onFinish: () => void;
  storageStatus: string;
}) {
  const { t, language } = useLanguage();
  const en = language === "en";
  const { data } = useLearning();
  const shortcuts = data.reading?.shortcuts !== false;
  const [focused, setFocused] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [filter, setFilter] = useState("all");
  const [cursor, setCursor] = useState(session.index);
  const [undo, setUndo] = useState<{
    options: string[];
    feedback: boolean;
  } | null>(null);
  const drawer = useRef<HTMLDialogElement>(null);
  const menu = useRef<HTMLDialogElement>(null);
  const result = useRef<HTMLParagraphElement>(null);
  const choices = useRef<HTMLFieldSetElement>(null);
  const pendingFocus = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const q = session.questions[session.index],
    selected = q ? session.answers[q.id] || [] : [],
    checked = session.config.mode === "practice" ? session.checked || [] : [],
    feedback = Boolean(q && checked.includes(q.id));
  function questionStatus(question: Session["questions"][number]) {
    const done = answered(question, session.answers);
    const isChecked =
      session.config.mode === "practice" &&
      checked.includes(question.id) &&
      done;
    const isWrong =
      isChecked &&
      !matches(session.answers[question.id], question.correctAnswers);
    return {
      done,
      isWrong,
      isRight: isChecked && !isWrong,
    };
  }
  function focusQuestion() {
    heading.current?.focus({ preventScroll: true });
    heading.current?.closest(".exam-layout")?.scrollTo(0, 0);
  }
  useEffect(() => {
    pendingFocus.current = false;
    focusQuestion();
  }, [session.index, reviewing]);
  useEffect(() => {
    if (!pendingFocus.current) return;
    pendingFocus.current = false;
    const target = feedback
      ? result.current
      : choices.current?.querySelector<HTMLInputElement>(
          "input:checked, input:enabled",
        );
    target?.focus();
    target?.scrollIntoView({ block: "center" });
  }, [feedback]);
  useEffect(() => {
    const desktop = matchMedia("(min-width: 1024px)");
    function resize() {
      if (!desktop.matches && pinned) {
        drawer.current?.close();
        setPinned(false);
      }
    }
    desktop.addEventListener("change", resize);
    return () => desktop.removeEventListener("change", resize);
  }, [pinned]);
  function toggleNavigator() {
    const panel = drawer.current!;
    if (panel.open) {
      panel.close();
      setPinned(false);
    } else {
      setCursor(session.index);
      panel.showModal();
    }
  }
  function check(value: boolean) {
    pendingFocus.current = true;
    onCheck(value);
  }
  function navigate(index: number) {
    if (!pinned) drawer.current?.close();
    setUndo(null);
    setCursor(index);
    if (index === session.index && !reviewing) focusQuestion();
    onNavigate(index);
    onReview(false);
  }
  function answer(id: string) {
    setUndo(null);
    onAnswer(id);
  }
  useEffect(() => {
    if (!shortcuts || busy || !q) return;
    function keydown(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        document.querySelector(":modal")
      )
        return;
      const el = e.target;
      if (
        !(el instanceof HTMLElement) ||
        el.isContentEditable ||
        el.closest(
          "textarea,select,[role=textbox],input:not([type=radio]):not([type=checkbox])",
        )
      )
        return;
      const key = e.key.toLowerCase();
      if (key === "escape") {
        if (pinned) toggleNavigator();
        else if (focused) setFocused(false);
        else if (reviewing) onReview(false);
        else return;
      } else if (el.closest("dialog")) return;
      else if (key === "n") toggleNavigator();
      else if (reviewing) return;
      else if (key === "f") onFlag();
      else if (/^[1-9]$/.test(key) && !feedback) {
        const input =
          choices.current?.querySelectorAll("input")[Number(key) - 1];
        if (!input || input.disabled) return;
        answer(input.value);
      } else if (
        key === "enter" &&
        !el.closest("button,a,summary") &&
        session.config.mode === "practice" &&
        !feedback &&
        answered(q, session.answers)
      )
        check(true);
      else if (
        (key === "arrowleft" || key === "arrowright") &&
        !el.closest("input")
      ) {
        const index = session.index + (key === "arrowleft" ? -1 : 1);
        if (session.questions[index]) navigate(index);
      } else return;
      e.preventDefault();
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  });
  const count = session.questions.filter((q) =>
    answered(q, session.answers),
  ).length;
  if (!q)
    return (
      <main className="page">
        <p role="alert">
          {" "}
          {t(
            "Sesi tidak valid. Kembali ke ruang belajar untuk memilih soal.",
          )}{" "}
        </p>
        <button onClick={onPause}>{t("Kembali")}</button>
      </main>
    );
  const visible = session.questions
    .map((question, index) => ({
      question,
      index,
      ...questionStatus(question),
    }))
    .filter(
      ({ question, done, isWrong }) =>
        filter === "all" ||
        (filter === "incomplete" && !done) ||
        (filter === "flagged" && session.flags.includes(question.id)) ||
        (filter === "wrong" && isWrong),
    );
  const active = visible.some((item) => item.index === cursor)
    ? cursor
    : visible[0]?.index;
  const menuTitle = en ? "Session menu" : "Menu sesi";
  const close = en ? "Close" : "Tutup";
  return (
    <main className={`exam-shell session-view${focused ? " focus-mode" : ""}`}>
      <header className="exam-header">
        <div>
          <strong className="session-extra">
            {CERTIFICATIONS[session.config.examType].code}
          </strong>
          <small className="session-extra">
            {reviewing
              ? t("Review sebelum submit")
              : t("Soal {index} dari {total}", {
                  index: session.index + 1,
                  total: session.questions.length,
                })}
          </small>
          <small className="session-position">
            {session.index + 1}/{session.questions.length}
          </small>
          <small className="save-state session-extra" role="status">
            <span title={t(storageStatus)}>
              {t(
                storageStatus.includes("Menyimpan")
                  ? "Menyimpan…"
                  : storageStatus.includes("tersinkron")
                    ? "Tersinkron"
                    : "Tersimpan lokal",
              )}
            </span>
          </small>
        </div>
        <div className="exam-tools">
          <Timer
            concealed={focused || data.reading?.hideTimer}
            deadline={session.deadline}
            onExpire={onFinish}
          />
        </div>
        <button
          className="navigator-toggle session-extra"
          disabled={busy}
          onClick={onPause}
        >
          {en ? "Pause" : "Jeda"}
        </button>
        <button
          className="navigator-toggle session-extra"
          onClick={() => onReview(!reviewing)}
        >
          {reviewing ? t("Kembali ke soal") : en ? "Summary" : "Ringkasan"}
        </button>
        <button
          className="navigator-toggle"
          aria-haspopup={pinned ? undefined : "dialog"}
          aria-controls="question-navigator"
          onClick={toggleNavigator}
        >
          {" "}
          {t("Navigator")}
        </button>
        <button
          className="navigator-toggle"
          aria-label={menuTitle}
          aria-haspopup="dialog"
          onClick={() => menu.current?.showModal()}
        >
          Menu
        </button>
        <div className="exam-progress-track" aria-hidden="true">
          <div
            style={{
              width: `${Math.round((count / Math.max(1, session.questions.length)) * 100)}%`,
            }}
          />
        </div>
      </header>
      <dialog ref={menu} className="session-menu" aria-label={menuTitle}>
        <div className="session-row">
          <h2>{menuTitle}</h2>
          <button onClick={() => menu.current?.close()}>{close}</button>
        </div>
        <p>{t(storageStatus)}</p>
        <button
          disabled={busy}
          onClick={() => {
            menu.current?.close();
            onPause();
          }}
        >
          {session.config.mode === "simulation"
            ? t("Simpan & keluar")
            : t("Simpan & jeda")}
        </button>
        {!reviewing && (
          <button
            disabled={busy || !selected.length}
            onClick={() => {
              setUndo({ options: selected, feedback });
              menu.current?.close();
              onClear();
            }}
          >
            {t("Hapus jawaban")}
          </button>
        )}
        <button
          aria-pressed={focused}
          onClick={() => {
            if (pinned) toggleNavigator();
            setFocused(!focused);
            menu.current?.close();
          }}
        >
          {en ? "Focus mode" : "Mode fokus"} ·{" "}
          {focused ? (en ? "On" : "Aktif") : en ? "Off" : "Nonaktif"}
        </button>
        <LanguageSelector />
        <ReadingSettings />
        {shortcuts && (
          <p>
            {en
              ? "1–9 Choose · F Flag · N Navigator · ←/→ Navigate · Enter Check (Practice) · Esc Close"
              : "1–9 Pilih · F Tandai · N Navigator · ←/→ Pindah · Enter Periksa (Latihan) · Esc Tutup"}
          </p>
        )}
      </dialog>
      <div className={`exam-layout${pinned ? " pinned" : ""}`}>
        <dialog
          ref={drawer}
          aria-label={t("Navigator soal")}
          id="question-navigator"
          className="navigator"
        >
          <div className="session-row">
            <h2>{t("Navigator soal")}</h2>
            {!pinned && (
              <button
                className="session-pin"
                onClick={() => {
                  drawer.current?.close();
                  setPinned(true);
                  drawer.current?.show();
                  heading.current?.focus();
                }}
              >
                {en ? "Pin" : "Sematkan"}
              </button>
            )}
            <button onClick={toggleNavigator}>{close}</button>
          </div>
          <p>
            {t("{count} lengkap · {flagged} ditandai", {
              count,
              flagged: session.flags.length,
            })}
          </p>
          <progress
            className="answer-progress"
            value={count}
            max={session.questions.length}
            aria-label={t("Progres jawaban")}
          />
          <select
            aria-label={en ? "Filter questions" : "Filter soal"}
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
              setCursor(session.index);
            }}
          >
            <option value="all">{en ? "All" : "Semua"}</option>
            <option value="incomplete">
              {en ? "Unanswered" : "Belum dijawab"}
            </option>
            <option value="flagged">{en ? "Flagged" : "Ditandai"}</option>
            {session.config.mode === "practice" && (
              <option value="wrong">{t("Salah")}</option>
            )}
          </select>
          <p role="status">
            {visible.length} {en ? "questions shown" : "soal ditampilkan"}
          </p>
          <div
            className="navigator-grid"
            onKeyDown={(e) => {
              const grid = e.currentTarget;
              const columns =
                getComputedStyle(grid).gridTemplateColumns.split(" ").length;
              const delta: Record<string, number> = {
                ArrowLeft: -1,
                ArrowRight: 1,
                ArrowUp: -columns,
                ArrowDown: columns,
              };
              if (!(e.key in delta)) return;
              e.preventDefault();
              const buttons = Array.from(grid.querySelectorAll("button"));
              const next =
                buttons.indexOf(e.target as HTMLButtonElement) + delta[e.key];
              buttons[next]?.focus();
            }}
          >
            {visible.map(({ question, index, done, isWrong, isRight }) => {
              const flag = session.flags.includes(question.id),
                stateClass = isWrong
                  ? "incorrect"
                  : done
                    ? `answered${isRight ? " correct" : ""}`
                    : "",
                statusLabel = isWrong
                  ? t("jawaban salah")
                  : isRight
                    ? t("jawaban benar")
                    : done
                      ? t("jawaban lengkap")
                      : t("belum lengkap");
              return (
                <button
                  key={question.id}
                  tabIndex={active === index ? 0 : -1}
                  onFocus={() => setCursor(index)}
                  aria-current={index === session.index ? "step" : undefined}
                  aria-label={t("Soal {index}, {status}{flag}", {
                    index: index + 1,
                    status: statusLabel,
                    flag: flag ? t(", ditandai") : "",
                  })}
                  className={`${stateClass} ${flag ? "flagged" : ""} ${index === session.index ? "current" : ""}`}
                  onClick={() => navigate(index)}
                >
                  {index + 1}
                  {done && <span className="completion" aria-hidden="true">{isWrong ? "×" : "✓"}</span>}
                  {flag && <span aria-hidden="true">•</span>}
                </button>
              );
            })}
          </div>
          <small>
            {en ? "✓ Complete · ● Flagged" : "✓ Lengkap · ● Ditandai"}
            {session.config.mode === "practice" && (en ? " · × Incorrect" : " · × Salah")}
          </small>
          <button
            className="secondary full-width"
            onClick={() => {
              if (!pinned) drawer.current?.close();
              onReview(true);
            }}
          >
            {" "}
            {t("Review semua soal")}{" "}
          </button>
        </dialog>
        <section className="exam-content" key={q.id}>
          {reviewing ? (
            <>
              <h1 ref={heading} tabIndex={-1}>
                {" "}
                {t("Periksa jawaban Anda")}{" "}
              </h1>
              <p className="review-counts">
                {count} {en ? "answered" : "terjawab"} · {session.questions.length - count}{" "}
                {en ? "blank or incomplete" : "kosong atau belum lengkap"} ·{" "}
                {session.flags.length} {en ? "flagged" : "ditandai"}
              </p>
              {count < session.questions.length && (
                <p id="submit-warning">
                  {en
                    ? "Blank or incomplete answers count as incorrect. You can return to any question before submitting."
                    : "Jawaban kosong atau belum lengkap dihitung salah. Anda bisa kembali ke soal sebelum mengirim jawaban."}
                </p>
              )}
              <div className="review-list">
                {session.questions.map((question, index) => {
                  const { done, isWrong, isRight } = questionStatus(question);
                  return (
                    <button
                      key={question.id}
                      className={
                        isWrong ? "incorrect" : isRight ? "correct" : ""
                      }
                      onClick={() => navigate(index)}
                    >
                      <strong>
                        {t("Soal")} {index + 1}
                      </strong>
                      <span>
                        {isWrong
                          ? t("Salah")
                          : isRight
                            ? t("Benar")
                            : done
                              ? t("Lengkap")
                              : t("Belum lengkap")}
                        {session.flags.includes(question.id)
                          ? t(" · Ditandai")
                          : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            (() => {
              const [stem, leadQuestion] = splitPrompt(q.prompt);
              return (
                <article className="panel question-panel dojo-sheet">
                  <div className="question-meta dojo-meta">
                    <span className="dojo-qnum">
                      {t("SOAL")} {session.index + 1} / {session.questions.length}
                    </span>
                    <span className="dojo-domain">{t(q.domain)}</span>
                    <button
                      className="text-button dojo-flag"
                      aria-pressed={session.flags.includes(q.id)}
                      onClick={onFlag}
                    >
                      {session.flags.includes(q.id)
                        ? t("● Ditandai")
                        : t("Tandai untuk review")}
                    </button>
                  </div>
                  <h1 ref={heading} tabIndex={-1} lang={q.lang}>
                    {stem}
                    {leadQuestion && (
                      <span className="prompt-lead">{leadQuestion}</span>
                    )}
                  </h1>
                  <fieldset ref={choices} disabled={busy || feedback}>
                    <legend>
                      {q.correctAnswers.length === 1
                        ? t("Pilih satu jawaban.")
                        : t("Pilih {count} jawaban.", {
                            count: q.correctAnswers.length,
                          })}
                    </legend>
                    <div className="choice-list">
                      {q.options.map((option) => (
                        <label
                          className={`choice ${selected.includes(option.id) ? "selected" : ""} ${feedback && q.correctAnswers.includes(option.id) ? "correct" : ""} ${feedback && selected.includes(option.id) && !q.correctAnswers.includes(option.id) ? "incorrect" : ""}`}
                          key={option.id}
                        >
                          <input
                            type={q.type === "single" ? "radio" : "checkbox"}
                            name={q.id}
                            checked={selected.includes(option.id)}
                            value={option.id}
                            onChange={() => answer(option.id)}
                            disabled={
                              !selected.includes(option.id) &&
                              q.type === "multiple" &&
                              selected.length >= q.correctAnswers.length
                            }
                          />
                          <strong className="choice-letter">{option.id}.</strong>
                          <span lang={q.lang}>{option.text}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {session.config.mode === "practice" && (
                    <div className="practice-feedback">
                      {!feedback ? (
                        <button
                          className="secondary"
                          disabled={!answered(q, session.answers)}
                          onClick={() => check(true)}
                        >
                          {" "}
                          {t("Periksa jawaban & pembahasan")}{" "}
                        </button>
                      ) : (
                        <>
                          <p
                            ref={result}
                            tabIndex={-1}
                            role="status"
                            className={
                              matches(selected, q.correctAnswers)
                                ? "success"
                                : "notice"
                            }
                          >
                            {matches(selected, q.correctAnswers)
                              ? t("Jawaban Anda benar.")
                              : t("Jawaban Anda belum tepat.")}
                          </p>
                          <QuestionReview
                            key={q.id}
                            progressive
                            question={q}
                            selected={selected}
                          />
                          <button
                            className="text-button"
                            onClick={() => check(false)}
                          >
                            {" "}
                            {t("Ubah jawaban")}{" "}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })()
          )}
        </section>
      </div>
      <footer className="exam-footer">
        <div className="primary-actions">
          {!reviewing && undo && !selected.length && (
            <button
              disabled={busy}
              onClick={() => {
                undo.options.forEach(onAnswer);
                if (undo.feedback) check(true);
                else heading.current?.focus();
                setUndo(null);
              }}
            >
              {en ? "Undo" : "Urungkan"}
            </button>
          )}
          {reviewing ? (
            <>
              <button onClick={() => onReview(false)}>
                {t("Kembali ke soal")}
              </button>
              <button className="primary" disabled={busy} onClick={onFinish}
                aria-describedby={count < session.questions.length ? "submit-warning" : undefined}>
                {busy ? t("Menyimpan…") : t("Submit ujian")}
              </button>
            </>
          ) : (
            <>
              <button
                disabled={session.index === 0}
                onClick={() => navigate(session.index - 1)}
              >
                {" "}
                {t("Sebelumnya")}{" "}
              </button>
              {session.index < session.questions.length - 1 ? (
                <button
                  className="primary"
                  onClick={() => navigate(session.index + 1)}
                >
                  {" "}
                  {t("Berikutnya")}{" "}
                </button>
              ) : (
                <button className="primary" onClick={() => onReview(true)}>
                  {" "}
                  {t("Review & submit")}{" "}
                </button>
              )}
            </>
          )}
        </div>
      </footer>
    </main>
  );
}
