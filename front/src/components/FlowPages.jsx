
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  ScanFace,
  Smartphone,
  X,
  Sparkles,
  LockKeyhole,
  RotateCcw,
  AlertCircle,
  LoaderCircle,
  Sun,
  Moon,
  Activity,
  Droplets,
  CircleCheck,
} from "lucide-react";

import "./FlowPages.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://127.0.0.1:8000"
).replace(/\/+$/, "");

// ==========================================
// توابع کمکی
// ==========================================

function normalizeDigits(value) {
  return String(value)
    .replace(/[۰-۹]/g, (digit) =>
      String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    )
    .replace(/[٠-٩]/g, (digit) =>
      String("٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    );
}

function getErrorMessage(error) {
  if (!error) return "خطای نامشخصی رخ داده است.";

  if (error.name === "AbortError") {
    return "درخواست تحلیل لغو شد.";
  }

  if (
    error instanceof TypeError ||
    error.message === "Failed to fetch"
  ) {
    return "ارتباط با سرور برقرار نشد. اتصال بک‌اند و تنظیمات CORS را بررسی کن.";
  }

  return error.message || "خطایی هنگام تحلیل تصویر رخ داد.";
}

function formatPercentage(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return "—";

  const percentage = number <= 1 ? number * 100 : number;

  return `${Math.max(0, Math.min(100, percentage)).toFixed(1)}٪`;
}

function getPercentageNumber(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) return 0;

  const percentage = number <= 1 ? number * 100 : number;

  return Math.max(0, Math.min(100, percentage));
}

const predictionLabels = {
  Normal: "پوست نرمال",
  Wrinkles: "چروک و خطوط ظریف",
  Acne: "جوش و آکنه",
  Blackheads: "جوش‌های سرسیاه",
  "Dark Spots": "لک و تیرگی",
  "Dry Skin": "خشکی پوست",
  "Oily Skin": "پوست چرب",
  Pores: "منافذ قابل مشاهده",
};

const subScoreLabels = {
  Normal: "وضعیت نرمال پوست",
  Wrinkles: "چروک و خطوط ظریف",
  Acne: "جوش و آکنه",
  Blackheads: "جوش‌های سرسیاه",
  "Dark Spots": "لک و تیرگی",
  "Dry Skin": "خشکی پوست",
  "Oily Skin": "چربی پوست",
  Pores: "منافذ پوست",
  acne: "جوش و آکنه",
  wrinkles: "چروک و خطوط ظریف",
  blackheads: "جوش‌های سرسیاه",
  "dark spots": "لک و تیرگی",
  dry: "خشکی پوست",
  oily: "چربی پوست",
  pores: "منافذ پوست",
  normal: "وضعیت نرمال پوست",
};

function getPredictionName(item) {
  if (typeof item === "string") return item;

  return (
    item?.name ||
    item?.class_name ||
    item?.label ||
    item?.condition ||
    "دسته‌بندی"
  );
}

function getPredictionValue(item) {
  if (typeof item === "number") return item;

  return (
    item?.probability ??
    item?.confidence ??
    item?.score ??
    null
  );
}

function getPredictionLabel(name) {
  return predictionLabels[name] || name || "نامشخص";
}

// ==========================================
// نمایش روتین مراقبتی
// ==========================================

function RoutineSection({ routine }) {
  if (!routine) return null;

  const morning =
    routine.am ||
    routine.morning ||
    routine.day ||
    [];

  const evening =
    routine.pm ||
    routine.evening ||
    routine.night ||
    [];

  const hasMorning = Array.isArray(morning) && morning.length > 0;
  const hasEvening = Array.isArray(evening) && evening.length > 0;

  const renderItems = (items) => {
    if (Array.isArray(items)) {
      return items.map((item, index) => (
        <div className="report-routine-item" key={index}>
          <span className="report-routine-check">
            <Check size={15} />
          </span>
          <span>
            {typeof item === "string"
              ? item
              : item?.name || item?.title || JSON.stringify(item)}
          </span>
        </div>
      ));
    }

    if (typeof items === "string") {
      return (
        <div className="report-routine-item">
          <span className="report-routine-check">
            <Check size={15} />
          </span>
          <span>{items}</span>
        </div>
      );
    }

    return null;
  };

  if (hasMorning || hasEvening) {
    return (
      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-eyebrow">SKINCARE PLAN</span>
            <h2>روتین پیشنهادی مراقبت</h2>
          </div>
          <span className="report-heading-icon">
            <Sparkles size={21} />
          </span>
        </div>

        <div className="report-routine-grid">
          {hasMorning && (
            <div className="report-routine-card morning">
              <div className="report-routine-title">
                <span className="report-routine-icon">
                  <Sun size={21} />
                </span>
                <div>
                  <strong>روتین صبح</strong>
                  <small>مراقبت روزانه پوست</small>
                </div>
              </div>

              <div className="report-routine-list">
                {renderItems(morning)}
              </div>
            </div>
          )}

          {hasEvening && (
            <div className="report-routine-card evening">
              <div className="report-routine-title">
                <span className="report-routine-icon">
                  <Moon size={21} />
                </span>
                <div>
                  <strong>روتین شب</strong>
                  <small>مراقبت پیش از خواب</small>
                </div>
              </div>

              <div className="report-routine-list">
                {renderItems(evening)}
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  // نمایش ساختارهای دیگر روتین بدون حذف اطلاعات دریافتی از API
  if (typeof routine === "string") {
    return (
      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-eyebrow">SKINCARE PLAN</span>
            <h2>روتین پیشنهادی مراقبت</h2>
          </div>
          <span className="report-heading-icon">
            <Sparkles size={21} />
          </span>
        </div>

        <div className="report-routine-card">
          {routine}
        </div>
      </section>
    );
  }

  if (typeof routine === "object") {
    return (
      <section className="report-section">
        <div className="report-section-heading">
          <div>
            <span className="report-eyebrow">SKINCARE PLAN</span>
            <h2>روتین پیشنهادی مراقبت</h2>
          </div>
          <span className="report-heading-icon">
            <Sparkles size={21} />
          </span>
        </div>

        <div className="report-routine-card report-routine-generic">
          {Object.entries(routine).map(([key, value]) => (
            <div className="report-generic-routine" key={key}>
              <strong>{key}</strong>
              {Array.isArray(value)
                ? renderItems(value)
                : <p>{String(value)}</p>}
            </div>
          ))}
        </div>
      </section>
    );
  }

  return null;
}

// ==========================================
// ورود و تأیید شماره موبایل
// ==========================================

export function PhoneLogin({ onSuccess, onBack }) {
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [stage, setStage] = useState("phone");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(117);

  useEffect(() => {
    if (stage !== "otp" || seconds <= 0) return;

    const timer = window.setInterval(() => {
      setSeconds((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [stage, seconds > 0]);

  const normalizedPhone = normalizeDigits(phone)
    .replace(/\D/g, "")
    .replace(/^98/, "0");

  const sendCode = () => {
    if (!/^09\d{9}$/.test(normalizedPhone)) {
      setError("شماره موبایل معتبر وارد کن.");
      return;
    }

    setPhone(normalizedPhone);
    setOtp("");
    setError("");
    setSeconds(117);
    setStage("otp");
  };

  const verify = () => {
    const normalizedOtp = normalizeDigits(otp).replace(/\D/g, "");

    if (!/^\d{4}$/.test(normalizedOtp)) {
      setError("کد چهاررقمی را کامل وارد کن.");
      return;
    }

    setError("");
    onSuccess?.(phone);
  };

  const handleOtpChange = (event, index) => {
    const value = normalizeDigits(event.target.value)
      .replace(/\D/g, "")
      .slice(-1);

    setOtp((current) => {
      const digits = current.split("");
      digits[index] = value;
      return digits.join("").slice(0, 4);
    });

    setError("");

    if (value && index < 3) {
      document.getElementById(`otp-${index + 1}`)?.focus();
    }
  };

  return (
    <main className="flow-shell" dir="rtl">
      <div className="flow-bubbles" aria-hidden="true">
        <i /><i /><i /><i /><i />
      </div>

      <header className="flow-top">
        <button className="flow-back" onClick={onBack} type="button">
          <ArrowRight size={20} />
          بازگشت
        </button>
        <div className="infinity-logo">∞</div>
      </header>

      <section className="login-panel">
        {stage === "phone" ? (
          <>
            <h1>خوش<span> آمدید</span></h1>
            <h2>خوشحالیم که دوباره می‌بینیمتون</h2>
            <p>شماره موبایلت رو برای ادامه وارد کن</p>

            <label className="flow-input">
              <Smartphone />
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                maxLength={13}
                value={phone}
                onChange={(event) => {
                  setPhone(
                    normalizeDigits(event.target.value)
                      .replace(/\D/g, "")
                      .slice(0, 13)
                  );
                  setError("");
                }}
                placeholder="شماره موبایل"
                onKeyDown={(event) => {
                  if (event.key === "Enter") sendCode();
                }}
              />
            </label>

            {error && <div className="flow-error">{error}</div>}

            <button className="flow-primary" onClick={sendCode} type="button">
              تایید <ArrowLeft />
            </button>
          </>
        ) : (
          <>
            <h1>تأیید <span>شماره</span></h1>
            <h2>کد ارسال‌شده به {phone} را وارد کن</h2>

            <button
              className="flow-link"
              type="button"
              onClick={() => {
                setStage("phone");
                setOtp("");
                setError("");
              }}
            >
              تغییر شماره موبایل
            </button>

            <div className="otp-inputs" dir="ltr">
              {[0, 1, 2, 3].map((index) => (
                <input
                  key={index}
                  id={`otp-${index}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  value={otp[index] || ""}
                  onChange={(event) => handleOtpChange(event, index)}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Backspace" &&
                      !otp[index] &&
                      index > 0
                    ) {
                      document.getElementById(`otp-${index - 1}`)?.focus();
                    }
                  }}
                />
              ))}
            </div>

            <div className="otp-time">
              {seconds > 0 ? (
                `ارسال مجدد تا ${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`
              ) : (
                <button
                  className="flow-link"
                  type="button"
                  onClick={() => {
                    setSeconds(117);
                    setOtp("");
                    setError("");
                  }}
                >
                  ارسال مجدد کد
                </button>
              )}
            </div>

            <p className="demo-note">
              حالت نمایشی: برای ادامه هر کد چهاررقمی قابل قبول است.
            </p>

            {error && <div className="flow-error">{error}</div>}

            <button className="flow-primary" onClick={verify} type="button">
              تایید کد <ArrowLeft />
            </button>
          </>
        )}
      </section>

      <footer className="flow-footer">
        <span>حریم خصوصی</span>
        <b>·</b>
        <span>شرایط استفاده</span>
        <b>·</b>
        <span>درباره ما</span>
      </footer>
    </main>
  );
}

// ==========================================
// رضایت کاربر و راهنمای عکاسی
// ==========================================

export function SkinConsent({ onContinue, onBack, answers }) {
  const [accepted, setAccepted] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const toggleAccepted = () => {
    setAccepted((value) => !value);
  };

  return (
    <main className="consent-shell" dir="rtl">
      <div className="consent-inner">
        <div className="face-map-art">
          <img
            src="/nely-skin-consent.png"
            alt="نمایش نواحی مختلف صورت برای بررسی ظاهری"
          />
          <span className="zone-label zone-forehead">چین‌وچروک</span>
          <span className="zone-label zone-nose">منافذ</span>
          <span className="zone-label zone-cheek">لک</span>
          <span className="zone-label zone-jaw">رنگ پوست</span>
        </div>

        <h1>پوستت رو تحلیل کنیم!</h1>

        <p className="consent-subtitle">
          صورتت رو اسکن کن تا ببینیم پوستت واقعاً به چه چیزی نیاز داره.
        </p>

        {answers && (
          <p className="consent-saved-note">
            اطلاعات اولیه پرسشنامه ثبت شد
            {answers.skinType ? ` · نوع پوست انتخابی: ${answers.skinType}` : ""}
          </p>
        )}

        <div
          className="consent-check"
          onClick={toggleAccepted}
          role="checkbox"
          aria-checked={accepted}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              toggleAccepted();
            }
          }}
        >
          <span className={`check-square ${accepted ? "checked" : ""}`}>
            {accepted && <Check size={18} />}
          </span>

          <span>
            با{" "}
            <a href="#terms" onClick={(event) => event.stopPropagation()}>
              شرایط استفاده
            </a>{" "}
            و{" "}
            <a href="#privacy" onClick={(event) => event.stopPropagation()}>
              حریم خصوصی
            </a>{" "}
            موافقم.
          </span>

          <span className="lock-bubble">
            <LockKeyhole />
          </span>
        </div>

        <button
          className="flow-primary"
          disabled={!accepted}
          onClick={() => setGuideOpen(true)}
          type="button"
        >
          شروع کنیم <ArrowLeft />
        </button>

        <button className="consent-secondary" onClick={onBack} type="button">
          <span>بازگشت به مرحله قبل</span>
          <span className="chat-dot">▰</span>
        </button>
      </div>

      {guideOpen && (
        <div
          className="guide-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-title"
        >
          <button
            className="guide-scrim"
            onClick={() => setGuideOpen(false)}
            aria-label="بستن"
            type="button"
          />

          <section className="guide-sheet">
            <button
              className="guide-close"
              onClick={() => setGuideOpen(false)}
              type="button"
              aria-label="بستن راهنما"
            >
              <X />
            </button>

            <div className="sheet-handle" />
            <h2 id="guide-title">نور مناسب</h2>
            <strong className="guide-important">مهم</strong>

            <p>
              عکس باید با نور یکنواخت و روبه‌رو گرفته شود.
              سایه شدید نتیجه را خراب می‌کند.
            </p>

            <div className="light-tips">
              <div>
                <img src="/remove-glasses.png" alt="برداشتن عینک" />
                <b>عینک رو بردار</b>
              </div>
              <div>
                <img src="/face-natural-light.png" alt="نور طبیعی" />
                <b>رو به نور بایست</b>
              </div>
              <div>
                <img src="/no-makeup.png" alt="بدون آرایش" />
                <b>آرایش نداشته باش</b>
              </div>
              <div>
                <img src="/center-face.png" alt="قرارگیری در مرکز کادر" />
                <b>خودت رو وسط کادر قرار بده</b>
              </div>
            </div>

            <div className="photo-examples">
              <div className="bad-photo">
                <img src="/nely-bad-photo.png" alt="نمونه عکس نادرست" />
                <b>عکس نادرست</b>
                <small>نور کم و سایه‌دار</small>
              </div>
              <div className="good-photo">
                <img src="/nely-good-photo.png" alt="نمونه عکس درست" />
                <b>عکس درست</b>
                <small>نور یکنواخت و روبه‌رو</small>
              </div>
            </div>

            <button
              className="flow-primary"
              onClick={onContinue}
              type="button"
            >
              متوجه شدم <ArrowLeft />
            </button>
          </section>
        </div>
      )}
    </main>
  );
}

// ==========================================
// صفحه گزارش حرفه‌ای تحلیل پوست
// ==========================================

export function AnalysisStatus({
  photo,
  photoPreview,
  answers,
  onDone,
  onRetake,
}) {
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    async function analyzePhoto() {
      setLoading(true);
      setResult(null);
      setError("");

      if (!photo) {
        setError("تصویری برای تحلیل انتخاب نشده است.");
        setLoading(false);
        return;
      }

      try {
        const formData = new FormData();

        formData.append("file", photo, photo.name || "face.jpg");

        if (answers) {
          formData.append("answers", JSON.stringify(answers));
        }

        const response = await fetch(`${API_URL}/api/analyze`, {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });

        let data;

        try {
          data = await response.json();
        } catch {
          throw new Error("پاسخ دریافتی از سرور قابل خواندن نیست.");
        }

        if (!response.ok) {
          const detail =
            typeof data.detail === "string"
              ? data.detail
              : Array.isArray(data.detail)
              ? data.detail.map((item) => item.msg || "خطای ورودی").join("، ")
              : "خطایی هنگام تحلیل تصویر رخ داد.";

          throw new Error(detail);
        }

        setResult(data);
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    analyzePhoto();

    return () => controller.abort();
  }, [photo, answers]);

  const rawPredictions =
    result?.all_predictions ||
    result?.top_predictions ||
    result?.dominant_conditions ||
    [];

  const predictions = Array.isArray(rawPredictions)
    ? rawPredictions
    : [];

  const primaryName =
    result?.predicted_condition ||
    (predictions.length ? getPredictionName(predictions[0]) : "");

  const primaryLabel = getPredictionLabel(primaryName);

  const overallScore =
    result?.overall_score !== undefined
      ? getPercentageNumber(result.overall_score)
      : null;

  const subScores =
    result?.sub_scores && typeof result.sub_scores === "object"
      ? Object.entries(result.sub_scores)
      : [];

  return (
    <main className="analysis-shell report-shell" dir="rtl">
      <div className="analysis-glow" />
      <div className="report-orb report-orb-one" />
      <div className="report-orb report-orb-two" />

      <header className="analysis-brand report-brand">
        <span className="infinity-logo">∞</span>
        <div>
          <strong>NELY</strong>
          <small>SMART SKIN ANALYSIS</small>
        </div>
      </header>

      <div className="report-page">
        {/* سربرگ گزارش */}
        <div className="report-header">
          <div>
            <span className="report-eyebrow">YOUR PERSONAL SKIN REPORT</span>
            <h1>
              گزارش هوشمند
              <span> پوست تو</span>
            </h1>
            <p>
              نتیجه بررسی تصویر پوستت آماده شده.
              جزئیات تحلیل رو در ادامه ببین.
            </p>
          </div>

          <div className="report-header-icon">
            <ScanFace size={35} />
            <span><Sparkles size={15} /></span>
          </div>
        </div>

        {/* کارت تصویر و وضعیت */}
        <section className="report-hero-card">
          <div className="report-photo">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="تصویر ثبت‌شده برای تحلیل پوست"
              />
            ) : (
              <div className="analysis-no-photo">
                <ScanFace size={42} />
              </div>
            )}

            <span className="report-photo-tag">
              <ScanFace size={14} />
              تصویر تحلیل‌شده
            </span>
          </div>

          <div className="report-hero-info">
            <span className="report-eyebrow">ANALYSIS SUMMARY</span>

            <h2>
              {loading
                ? "در حال بررسی پوست..."
                : error
                ? "تحلیل کامل نشد"
                : "تحلیل پوست انجام شد"}
            </h2>

            <p>
              {loading
                ? "مدل هوش مصنوعی در حال بررسی ویژگی‌های تصویر است."
                : error
                ? "در دریافت نتیجه مشکلی پیش آمده است."
                : "نتایج زیر بر اساس خروجی مدل تحلیل تصویر تهیه شده‌اند."}
            </p>

            {!loading && !error && (
              <div className="report-status">
                <CircleCheck size={17} />
                گزارش آماده مشاهده است
              </div>
            )}

            {loading && (
              <div className="report-status report-status-loading">
                <LoaderCircle size={17} className="analysis-spinner" />
                در حال پردازش تصویر
              </div>
            )}
          </div>
        </section>

        {/* حالت انتظار */}
        {loading && (
          <section className="report-loading-card">
            <div className="report-loading-visual">
              <div className="report-loading-ring">
                <ScanFace size={42} />
              </div>
              <span className="report-loading-spark spark-one">✦</span>
              <span className="report-loading-spark spark-two">✧</span>
            </div>

            <h2>داریم پوستت رو بهتر می‌شناسیم...</h2>
            <p>
              مدل هوش مصنوعی در حال پردازش تصویر و استخراج ویژگی‌های پوسته.
              این مرحله ممکنه کمی زمان ببره.
            </p>

            <div className="report-loading-track">
              <span />
            </div>
          </section>
        )}

        {/* حالت خطا */}
        {!loading && error && (
          <section className="report-error-card">
            <div className="report-error-icon">
              <AlertCircle size={30} />
            </div>
            <h2>مشکلی در تحلیل تصویر پیش اومد</h2>
            <p>{error}</p>

            <button
              className="report-button report-button-primary"
              onClick={onRetake}
              type="button"
            >
              <RotateCcw size={17} />
              تلاش دوباره
            </button>
          </section>
        )}

        {/* گزارش اصلی */}
        {!loading && result && (
          <>
            {/* نتیجه اصلی و امتیاز کلی */}
            <section className="report-overview-grid">
              <div className="report-primary-card">
                <span className="report-eyebrow">MAIN DETECTED RESULT</span>

                <div className="report-primary-content">
                  <div className="report-primary-icon">
                    <Droplets size={27} />
                  </div>

                  <div>
                    <small>دسته اصلی شناسایی‌شده</small>
                    <h2>{primaryLabel}</h2>
                  </div>
                </div>

                {result.confidence !== undefined && (
                  <div className="report-confidence">
                    <div>
                      <span>میزان اطمینان مدل</span>
                      <strong>{formatPercentage(result.confidence)}</strong>
                    </div>

                    <div className="report-progress-track">
                      <span
                        style={{
                          width: `${getPercentageNumber(result.confidence)}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="report-primary-footer">
                  <Sparkles size={16} />
                  نتیجه بر اساس پیش‌بینی مدل هوش مصنوعی
                </div>
              </div>

              {overallScore !== null && (
                <div className="report-score-card">
                  <span className="report-eyebrow">OVERALL SCORE</span>

                  <div
                    className="report-score-circle"
                    style={{
                      "--score": `${overallScore * 3.6}deg`,
                    }}
                  >
                    <div>
                      <strong>{overallScore.toFixed(0)}</strong>
                      <small>از ۱۰۰</small>
                    </div>
                  </div>

                  <h3>امتیاز کلی تحلیل</h3>
                  <p>
                    امتیاز محاسبه‌شده توسط مدل
                  </p>
                </div>
              )}
            </section>

            {/* پیش‌بینی‌های مدل */}
            <section className="report-section">
              <div className="report-section-heading">
                <div>
                  <span className="report-eyebrow">AI PREDICTIONS</span>
                  <h2>نتایج بررسی پوست</h2>
                  <p>میزان احتمال هر دسته در خروجی مدل</p>
                </div>

                <span className="report-heading-icon">
                  <Activity size={22} />
                </span>
              </div>

              {predictions.length > 0 ? (
                <div className="report-prediction-list">
                  {predictions.map((item, index) => {
                    const name = getPredictionName(item);
                    const value = getPredictionValue(item);
                    const percentage =
                      value === null ? null : getPercentageNumber(value);

                    return (
                      <div
                        className="report-prediction-item"
                        key={`${name}-${index}`}
                      >
                        <div className="report-prediction-top">
                          <div className="report-prediction-name">
                            <span className="report-prediction-number">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            <strong>{getPredictionLabel(name)}</strong>
                          </div>

                          <strong className="report-prediction-value">
                            {value === null ? "—" : formatPercentage(value)}
                          </strong>
                        </div>

                        <div className="report-progress-track">
                          <span
                            style={{
                              width: `${percentage ?? 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="report-empty">
                  فهرست پیش‌بینی‌ها در پاسخ سرور وجود ندارد.
                </div>
              )}
            </section>

            {/* امتیازهای جزئی */}
            {subScores.length > 0 && (
              <section className="report-section">
                <div className="report-section-heading">
                  <div>
                    <span className="report-eyebrow">SKIN FEATURES</span>
                    <h2>ویژگی‌های بررسی‌شده</h2>
                    <p>جزئیات امتیازهای ثبت‌شده برای ویژگی‌های پوست</p>
                  </div>

                  <span className="report-heading-icon">
                    <ScanFace size={22} />
                  </span>
                </div>

                <div className="report-feature-grid">
                  {subScores.map(([key, value]) => {
                    const percentage = getPercentageNumber(value);

                    return (
                      <div className="report-feature-card" key={key}>
                        <div className="report-feature-top">
                          <strong>
                            {subScoreLabels[key] || key}
                          </strong>
                          <span>{formatPercentage(value)}</span>
                        </div>

                        <div className="report-progress-track">
                          <span
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* روتین مراقبتی */}
            <RoutineSection routine={result.routine} />

            {/* اطلاعات تکمیلی */}
            <div className="report-info-note">
              <ShieldCheck size={20} />
              <div>
                <strong>درباره نتیجه تحلیل</strong>
                <p>
                  این گزارش بر اساس پردازش تصویر و خروجی مدل هوش مصنوعی
                  تهیه شده و تشخیص پزشکی قطعی یا جایگزین نظر متخصص پوست نیست.
                </p>
              </div>
            </div>

            {/* دکمه‌ها */}
            <div className="report-actions">
              <button
                className="report-button report-button-primary"
                onClick={onDone}
                type="button"
              >
                مشاهده ادامه گزارش
                <ArrowLeft size={18} />
              </button>

              <button
                className="report-button report-button-secondary"
                onClick={onRetake}
                type="button"
              >
                <RotateCcw size={17} />
                ثبت تصویر جدید
              </button>
            </div>
          </>
        )}

        <footer className="report-footer">
          <span className="report-footer-logo">NELY</span>
          <span>SMART SKIN ANALYSIS</span>
          <span>© NELY</span>
        </footer>
      </div>
    </main>
  );
}

// ==========================================
// صفحات معرفی اولیه
// ==========================================

export function Onboarding({ onComplete }) {
  const [index, setIndex] = useState(0);

  const slides = [
    {
      title: (
        <>
          با پوست خودت
          <br />
          <em>بیشتر آشنا شو</em>
        </>
      ),
      desc: "در کمتر از چند دقیقه، مسیر شناخت و مراقبت از پوستت رو شروع کن.",
      image: "/a_clean_modern_pastel_toned_beauty_skin_care_con2.png",
      tag: "شناخت بهتر پوست",
    },
    {
      title: (
        <>
          تحلیل هوشمند مصنوعی
          <br />
          <em>مستقیم روی چهره شما</em>
        </>
      ),
      desc: "با کمک پردازش تصویر، ویژگی‌های ظاهری پوستت رو بررسی می‌کنیم.",
      image: "/a_clean_modern_pastel_toned_beauty_skin_care_con3.png",
      tag: "تحلیل تصویری",
    },
    {
      title: (
        <>
          روتین مراقبتی
          <br />
          <em>متناسب با نیاز تو</em>
        </>
      ),
      desc: "با پاسخ به چند سؤال و ثبت تصویر مناسب، برای مراقبت آگاهانه‌تر آماده شو.",
      image: "/a_clean_modern_pastel_toned_beauty_skin_care_con4.png",
      tag: "مراقبت شخصی‌سازی‌شده",
    },
  ];

  const slide = slides[index];

  return (
    <main className="onboarding-shell" dir="rtl">
      <button
        className="onboarding-skip"
        onClick={onComplete}
        type="button"
      >
        رد کردن
      </button>

      <div className="onboarding-orb orb-a" />
      <div className="onboarding-orb orb-b" />

      <section className="onboarding-content">
        <div className="onboarding-visual">
          <img src={slide.image} alt="تحلیل هوشمند پوست" />

          <div className="onboarding-scan-frame">
            <i /><i /><i /><i />
          </div>

          <span className="onboarding-chip">
            <Sparkles size={15} />
            {slide.tag}
          </span>
        </div>

        <div className="onboarding-copy">
          <span className="onboarding-kicker">
            NELY · SMART SKIN
          </span>

          <h1>{slide.title}</h1>
          <p>{slide.desc}</p>

          <div className="onboarding-points">
            <span>
              <ScanFace />
              تحلیل هوشمند پوست
            </span>
            <span>
              <ShieldCheck />
              حفظ حریم خصوصی
            </span>
            <span>
              <Sparkles />
              پیشنهاد شخصی‌سازی‌شده
            </span>
          </div>
        </div>
      </section>

      <footer className="onboarding-footer">
        <div className="onboarding-dots">
          {slides.map((_, slideIndex) => (
            <button
              key={slideIndex}
              type="button"
              aria-label={`صفحه ${slideIndex + 1}`}
              className={index === slideIndex ? "active" : ""}
              onClick={() => setIndex(slideIndex)}
            />
          ))}
        </div>

        <button
          className="flow-primary"
          onClick={() =>
            index === slides.length - 1
              ? onComplete()
              : setIndex((value) => value + 1)
          }
          type="button"
        >
          {index === slides.length - 1 ? "شروع کنیم" : "بعدی"}
          <ArrowLeft />
        </button>
      </footer>
    </main>
  );
}
