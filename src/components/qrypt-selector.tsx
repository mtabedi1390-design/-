"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SelectionRecordDTO } from "@/lib/api-types";
import { ALGORITHM } from "@/lib/selection";

type RequestState = "idle" | "loading" | "success" | "error";
type CopyState = "idle" | "copied" | "error";
type Locale = "fa" | "en";

interface QryptSelectorProps {
  itemCount: string;
  interfaceKind: "cloud" | "appliance";
  interfaceLabel: string;
  smallBlockMode: boolean;
}

const messages = {
  fa: {
    language: "English",
    brandSubtitle: "آنتروپی کوانتومی · انتخاب غزل حافظ",
    eyebrow: "یک انتخاب، با تصادف کوانتومی",
    title: "فال حافظ",
    subtitle: "شماره‌ای از دیوان حافظ، با آنتروپی کوانتومی Qrypt انتخاب می‌شود.",
    range: "۴۹۵ غزل · احتمال برابر",
    source: "منبع آنتروپی",
    sourceDetail: "Qrypt · دریافت مستقیم از ارائه‌دهنده",
    idle: "آمادهٔ انتخاب",
    loading: "در حال دریافت آنتروپی",
    error: "انتخاب انجام نشد",
    request: "انتخاب یک شماره",
    requestAgain: "انتخاب دوباره",
    retry: "تلاش دوباره",
    requestNote: "هر بار، آنتروپی تازه از Qrypt دریافت می‌شود.",
    successNote: "انتخاب با خروجی معتبر Qrypt انجام شد؛ بدون مولد تصادفی محلی.",
    copy: "کپی شماره",
    copied: "شماره کپی شد",
    copyError: "کپی در دسترس نیست",
    ganjoorLabel: "غزل انتخاب‌شده",
    ganjoorLink: "مشاهدهٔ غزل شماره",
    onGanjoor: "در گنجور",
    science: "روش علمی و گزارش انتخاب",
    scienceSub: "روش نمونه‌گیری · احتمال · اعتبارسنجی",
    statusIdle: "روش و مشخصات",
    statusLoading: "در حال دریافت",
    statusSuccess: "داده از Qrypt دریافت شد",
    statusError: "بدون انتخاب",
    footer: "انتخاب یکنواخت از میان غزلیات حافظ",
    footerLink: "فهرست غزلیات",
    errorFallback: "ارتباط با Qrypt برقرار نشد. هیچ عددی انتخاب نشده است؛ دوباره تلاش کنید.",
    matrixTitle: "مشخصات روش انتخاب",
    matrixStatus: "توصیف ریاضی",
    groups: ["دریافت آنتروپی", "ساخت عدد صحیح", "نگاشت یکنواخت گسسته", "اعتبارسنجی و محدودیت‌ها"],
    labels: {
      provider: "ارائه‌دهنده",
      endpoint: "درخواست API",
      blockSize: "اندازهٔ بلوک دریافتی",
      inputWidth: "عرض نامزد",
      bytesUsed: "بایت مصرفی برای هر نامزد",
      bytesDiscarded: "بایت کنارگذاشته‌شده در هر پاسخ",
      encoding: "نوع ورودی",
      endian: "ترتیب بایت",
      conversion: "تبدیل",
      cardinality: "تعداد مقادیر ورودی",
      domain: "دامنهٔ عدد خام",
      outcomes: "خروجی‌های مجاز",
      threshold: "آستانهٔ پذیرش",
      accepted: "بازهٔ پذیرفته‌شده",
      rejected: "بازهٔ ردشده",
      residue: "باقی‌ماندهٔ تقسیم",
      rejectionProbability: "احتمال رد هر نامزد",
      preimages: "تعداد پیش‌تصویر هر خروجی",
      mapping: "نگاشت نهایی",
      bias: "سوگیری پیمانه‌ای",
      probability: "احتمال هر خروجی",
      transport: "اعتبارسنجی انتقال",
      length: "اعتبارسنجی طول",
      rejectionHandling: "مدیریت رد نمونه",
      retryLimit: "حداکثر تلاش متوالی",
      fallback: "مولد جایگزین محلی",
      entropyInterpretation: "تفسیر عرض ورودی",
      trust: "مرز اعتماد",
      timestamp: "زمان درخواست",
      completed: "زمان تکمیل",
      received: "کل بایت دریافتی",
      consumed: "بایت مصرف‌شده",
      discarded: "بایت دورریخته‌شده",
      entropySize: "عرض ورودی هر نامزد",
      selected: "شمارهٔ انتخاب‌شده",
      rejections: "نامزدهای ردشده",
      requests: "تعداد درخواست به Qrypt",
      genuine: "خروجی ارائه‌دهنده",
      audit: "ثبت گزارش",
      algorithm: "الگوریتم نمونه‌گیری",
      interface: "رابط فعال",
      outcomesShort: "دامنهٔ انتخاب",
      emptyAudit: "پس از اولین انتخاب، جزئیات واقعی همان درخواست در این بخش ثبت می‌شود.",
      sourceStatement: "پاسخ موفق، صحت پاسخ و ساختار داده را تأیید می‌کند؛ نه به‌تنهایی منشأ فیزیکی آنتروپی را.",
      legacyNote: "رابط قدیمی Cloud حداقل ۱ کیبی‌بایت برمی‌گرداند؛ از هر پاسخ فقط بخش ورودی لازم استفاده می‌شود.",
      compactNote: "حالت بلوک کوچک با API جدید Qrypt فعال است؛ برای ۴۹۵ خروجی، فقط ۲ بایت برای هر نامزد درخواست می‌شود.",
    },
  },
  en: {
    language: "فارسی",
    brandSubtitle: "QUANTUM ENTROPY · HAFEZ SELECTION",
    eyebrow: "A measured moment of chance",
    title: "The Hafez draw",
    subtitle: "One ghazal number, selected using Qrypt quantum entropy.",
    range: "495 ghazals · equal probability",
    source: "ENTROPY SOURCE",
    sourceDetail: "Qrypt · direct provider output",
    idle: "Ready to draw",
    loading: "Acquiring entropy",
    error: "Selection unavailable",
    request: "Draw a number",
    requestAgain: "Draw another",
    retry: "Try again",
    requestNote: "Fresh Qrypt entropy is requested for every draw.",
    successNote: "Selected from validated Qrypt output · no local random fallback.",
    copy: "Copy number",
    copied: "Number copied",
    copyError: "Copy unavailable",
    ganjoorLabel: "YOUR SELECTED GHAZAL",
    ganjoorLink: "Read ghazal",
    onGanjoor: "on Ganjoor",
    science: "Scientific method & selection record",
    scienceSub: "Sampling · probability · validation",
    statusIdle: "Method & parameters",
    statusLoading: "Request in progress",
    statusSuccess: "Qrypt output received",
    statusError: "No selection",
    footer: "Uniform selection from Hafez’s ghazals",
    footerLink: "All ghazals",
    errorFallback: "The Qrypt request could not be completed. No number was selected; please try again.",
    matrixTitle: "Selection method specification",
    matrixStatus: "MATHEMATICAL SPECIFICATION",
    groups: ["Entropy acquisition", "Integer construction", "Discrete uniform mapping", "Validation & limitations"],
    labels: {
      provider: "Provider",
      endpoint: "API request",
      blockSize: "Provider block size",
      inputWidth: "Candidate width",
      bytesUsed: "Bytes consumed per candidate",
      bytesDiscarded: "Bytes discarded per response",
      encoding: "Input encoding",
      endian: "Byte order",
      conversion: "Conversion",
      cardinality: "Input cardinality",
      domain: "Raw integer domain",
      outcomes: "Eligible outcomes",
      threshold: "Acceptance threshold",
      accepted: "Accepted interval",
      rejected: "Rejection interval",
      residue: "Rejected residue classes",
      rejectionProbability: "Candidate rejection probability",
      preimages: "Accepted preimages per outcome",
      mapping: "Final mapping",
      bias: "Modulo-reduction bias",
      probability: "Outcome probability",
      transport: "Transport validation",
      length: "Length validation",
      rejectionHandling: "Rejection handling",
      retryLimit: "Maximum consecutive attempts",
      fallback: "Local fallback",
      entropyInterpretation: "Input-width interpretation",
      trust: "Trust boundary",
      timestamp: "Request timestamp",
      completed: "Completed timestamp",
      received: "Total bytes received",
      consumed: "Bytes consumed",
      discarded: "Bytes discarded",
      entropySize: "Candidate input width",
      selected: "Selected number",
      rejections: "Rejected candidates",
      requests: "Qrypt requests",
      genuine: "Provider-generated output",
      audit: "Audit persistence",
      algorithm: "Sampling algorithm",
      interface: "Active interface",
      outcomesShort: "Eligible range",
      emptyAudit: "The actual details of your first selection will appear here.",
      sourceStatement: "A successful response confirms response and schema integrity; it is not, by itself, independent verification of the physical entropy source.",
      legacyNote: "The legacy Cloud endpoint returns at least 1 KiB; only the required input portion of each response is used.",
      compactNote: "Compact-block mode uses Qrypt’s newer API; a 2-byte block is requested for each 495-way candidate.",
    },
  },
} as const;

type LocaleCopy = (typeof messages)[Locale];

function Icon({ name, className = "" }: { name: "globe" | "arrow" | "external" | "copy" | "check" | "chevron" | "shield" | "spark"; className?: string }) {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  let drawing: ReactNode;
  if (name === "globe") {
    drawing = <><circle cx="12" cy="12" r="9" {...common} /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" {...common} /></>;
  } else if (name === "arrow") {
    drawing = <><path d="M5 12h14M13 6l6 6-6 6" {...common} /></>;
  } else if (name === "external") {
    drawing = <><path d="M14 4h6v6M20 4l-9 9" {...common} /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" {...common} /></>;
  } else if (name === "copy") {
    drawing = <><rect x="8" y="8" width="12" height="12" rx="2" {...common} /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" {...common} /></>;
  } else if (name === "check") {
    drawing = <path d="m5 12 4 4L19 6" {...common} />;
  } else if (name === "chevron") {
    drawing = <path d="m6 9 6 6 6-6" {...common} />;
  } else if (name === "shield") {
    drawing = <><path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Z" {...common} /><path d="m8.5 12 2.2 2.2 4.8-4.8" {...common} /></>;
  } else {
    drawing = <><path d="m12 2 1.8 7.2L21 12l-7.2 2.8L12 22l-1.8-7.2L3 12l7.2-2.8L12 2Z" {...common} /><path d="m19 2 .7 2.3L22 5l-2.3.7L19 8l-.7-2.3L16 5l2.3-.7L19 2Z" {...common} /></>;
  }
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">{drawing}</svg>;
}

function isSelectionRecord(value: unknown): value is SelectionRecordDTO {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  if (
    typeof record.value !== "string" ||
    !/^[1-9][0-9]*$/.test(record.value) ||
    typeof record.itemCount !== "string" ||
    !/^[1-9][0-9]*$/.test(record.itemCount) ||
    record.genuineProviderOutput !== true ||
    typeof record.providerName !== "string" ||
    typeof record.interfaceName !== "string" ||
    typeof record.requestTimestamp !== "string" ||
    typeof record.completedTimestamp !== "string" ||
    typeof record.algorithm !== "string" ||
    typeof record.totalBytesReceived !== "number" ||
    typeof record.bytesConsumed !== "number" ||
    typeof record.bytesDiscarded !== "number" ||
    typeof record.entropyBits !== "number" ||
    typeof record.rejectionCount !== "number" ||
    typeof record.requestCount !== "number" ||
    typeof record.auditPersisted !== "boolean" ||
    !Number.isSafeInteger(record.totalBytesReceived) ||
    !Number.isSafeInteger(record.bytesConsumed) ||
    !Number.isSafeInteger(record.bytesDiscarded) ||
    !Number.isSafeInteger(record.entropyBits) ||
    !Number.isSafeInteger(record.rejectionCount) ||
    !Number.isSafeInteger(record.requestCount) ||
    record.requestCount < 1 ||
    record.algorithm.trim().length === 0
  ) {
    return false;
  }
  try {
    const selected = BigInt(record.value);
    const count = BigInt(record.itemCount);
    const candidateBytes = record.entropyBits / 8;
    return (
      selected >= 1n &&
      selected <= count &&
      record.totalBytesReceived >= record.bytesConsumed &&
      record.bytesConsumed === record.requestCount * candidateBytes &&
      record.bytesDiscarded >= 0 &&
      record.totalBytesReceived === record.bytesConsumed + record.bytesDiscarded &&
      record.entropyBits >= 8 &&
      record.entropyBits <= 128 &&
      record.entropyBits % 8 === 0 &&
      record.rejectionCount >= 0 &&
      record.requestCount === record.rejectionCount + 1 &&
      !Number.isNaN(Date.parse(record.requestTimestamp)) &&
      !Number.isNaN(Date.parse(record.completedTimestamp)) &&
      Date.parse(record.completedTimestamp) >= Date.parse(record.requestTimestamp)
    );
  } catch {
    return false;
  }
}

function formatUtc(value: string, locale: Locale): string {
  const formatted = new Intl.DateTimeFormat(locale === "fa" ? "fa-IR" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
  return formatted + " UTC";
}

function AuditRow({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return <div className={"audit-row" + (wide ? " audit-row-wide" : "")}><dt>{label}</dt><dd>{children}</dd></div>;
}

function ParameterGroup({ index, title, children }: { index: string; title: string; children: ReactNode }) {
  return (
    <section className="parameter-group">
      <h3><span>{index}</span>{title}</h3>
      <dl className="audit-grid">{children}</dl>
    </section>
  );
}

function ScientificParameterMatrix({
  itemCount,
  interfaceKind,
  smallBlockMode,
  locale,
}: {
  itemCount: string;
  interfaceKind: "cloud" | "appliance";
  smallBlockMode: boolean;
  locale: Locale;
}) {
  const t = messages[locale];
  const l = t.labels;
  const count = BigInt(itemCount);
  const sampleBits = smallBlockMode ? 16 : 128;
  const sampleBytes = sampleBits / 8;
  const sampleSpace = 1n << BigInt(sampleBits);
  const remainder = sampleSpace % count;
  const threshold = (sampleSpace / count) * count;
  const preimages = sampleSpace / count;
  const rejection = remainder === 0n
    ? "0"
    : remainder.toString() + " / 2^" + sampleBits + " ≈ " + (Number(remainder) / Number(sampleSpace)).toExponential(6);
  const sourceBytes = smallBlockMode ? sampleBytes : interfaceKind === "cloud" ? 1024 : 16;
  const endpoint = smallBlockMode
    ? "POST eaas-aws.qrypt.com/api/v1/entropy · block_size=2"
    : interfaceKind === "cloud"
      ? "GET api-eus.qrypt.com/api/v1/quantum-entropy?size=1"
      : "POST configured Appliance endpoint · block_size=16";
  const providerName = interfaceKind === "appliance" ? "Qrypt Quantum Entropy Appliance" : "Qrypt Hosted EaaS";

  return (
    <section className="parameter-matrix" aria-label={t.matrixTitle}>
      <div className="matrix-heading">
        <span>{t.matrixTitle}</span>
        <small><i />{t.matrixStatus}</small>
      </div>
      <ParameterGroup index="01" title={t.groups[0]}>
        <AuditRow label={l.provider}>{providerName}</AuditRow>
        <AuditRow label={l.endpoint} wide><span dir="ltr" className="technical-value">{endpoint}</span></AuditRow>
        <AuditRow label={l.blockSize}>{sourceBytes.toLocaleString(locale === "fa" ? "fa-IR" : "en-US")} bytes</AuditRow>
        <AuditRow label={l.inputWidth}>{sampleBits} bits</AuditRow>
        <AuditRow label={l.bytesUsed}>{sampleBytes} bytes</AuditRow>
        <AuditRow label={l.bytesDiscarded}>{sourceBytes - sampleBytes} bytes</AuditRow>
      </ParameterGroup>
      <ParameterGroup index="02" title={t.groups[1]}>
        <AuditRow label={l.encoding}>{sampleBits}-bit unsigned integer</AuditRow>
        <AuditRow label={l.endian}>Big-endian</AuditRow>
        <AuditRow label={l.conversion} wide><span dir="ltr" className="technical-value">R = int.from_bytes(B[0:{sampleBytes}], "big", signed=False)</span></AuditRow>
        <AuditRow label={l.cardinality} wide><span dir="ltr" className="technical-value">M = 2^{sampleBits} = {sampleSpace.toString()}</span></AuditRow>
        <AuditRow label={l.domain} wide><span dir="ltr" className="technical-value">0 ≤ R ≤ 2^{sampleBits} − 1</span></AuditRow>
      </ParameterGroup>
      <ParameterGroup index="03" title={t.groups[2]}>
        <AuditRow label={l.outcomes}>N = {count.toString()} · 1–{count.toString()}</AuditRow>
        <AuditRow label={l.threshold} wide><span dir="ltr" className="technical-value">L = ⌊2^{sampleBits} / N⌋ × N = {threshold.toString()}</span></AuditRow>
        <AuditRow label={l.accepted} wide><span dir="ltr" className="technical-value">0 ≤ R &lt; L</span></AuditRow>
        <AuditRow label={l.rejected} wide><span dir="ltr" className="technical-value">L ≤ R &lt; 2^{sampleBits}</span></AuditRow>
        <AuditRow label={l.residue}><span dir="ltr" className="technical-value">2^{sampleBits} mod N = {remainder.toString()}</span></AuditRow>
        <AuditRow label={l.rejectionProbability}>{rejection}</AuditRow>
        <AuditRow label={l.preimages}>{preimages.toString()}</AuditRow>
        <AuditRow label={l.mapping} wide><span dir="ltr" className="technical-value">index = (R mod N) + 1</span></AuditRow>
        <AuditRow label={l.bias}>0 · rejection sampling</AuditRow>
        <AuditRow label={l.probability}>1 / {count.toString()} · conditional on uniform input</AuditRow>
      </ParameterGroup>
      <ParameterGroup index="04" title={t.groups[3]}>
        <AuditRow label={l.transport}>HTTPS · status · JSON · canonical Base64</AuditRow>
        <AuditRow label={l.length}>{sourceBytes} decoded bytes per response</AuditRow>
        <AuditRow label={l.rejectionHandling}>Discard candidate · acquire fresh Qrypt output</AuditRow>
        <AuditRow label={l.retryLimit}>8 · fail closed</AuditRow>
        <AuditRow label={l.fallback}>Disabled</AuditRow>
        <AuditRow label={l.entropyInterpretation} wide>{sampleBits} bits is the candidate width; it is not an independent measurement of the source’s min-entropy.</AuditRow>
        <AuditRow label={l.trust} wide>{t.labels.sourceStatement}</AuditRow>
      </ParameterGroup>
      <p className="matrix-note">{smallBlockMode ? t.labels.compactNote : t.labels.legacyNote}</p>
    </section>
  );
}

export default function QryptSelector({ itemCount, interfaceKind, interfaceLabel, smallBlockMode }: QryptSelectorProps) {
  const [locale, setLocale] = useState<Locale>("fa");
  const [requestState, setRequestState] = useState<RequestState>("idle");
  const [record, setRecord] = useState<SelectionRecordDTO | null>(null);
  const [error, setError] = useState("");
  const [auditOpen, setAuditOpen] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const requestLock = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const t: LocaleCopy = messages[locale];

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("qrypt-locale");
      if (saved === "fa" || saved === "en") setLocale(saved);
    } catch {
      // The switch remains available for this session.
    }
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "fa" ? "rtl" : "ltr";
    try {
      window.localStorage.setItem("qrypt-locale", locale);
    } catch {
      // Private browsing may disable storage.
    }
  }, [locale]);

  async function requestSelection() {
    if (requestLock.current) return;
    requestLock.current = true;
    setRequestState("loading");
    setRecord(null);
    setError("");
    setCopyState("idle");

    try {
      const response = await fetch("/api/select", {
        method: "POST",
        headers: { Accept: "application/json", "X-Hafez-Action": "select" },
        cache: "no-store",
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok || !isSelectionRecord(body)) throw new Error(t.errorFallback);
      setRecord(body);
      setRequestState("success");
    } catch {
      setRecord(null);
      setError(t.errorFallback);
      setRequestState("error");
    } finally {
      requestLock.current = false;
    }
  }

  async function copyNumber() {
    if (!record) return;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(record.value);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied) {
      const textarea = document.createElement("textarea");
      textarea.value = record.value;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        copied = document.execCommand("copy");
      } catch {
        copied = false;
      }
      textarea.remove();
    }
    setCopyState(copied ? "copied" : "error");
    if (copyTimer.current) clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyState("idle"), 2200);
  }

  const loading = requestState === "loading";
  const buttonLabel = loading
    ? t.loading
    : requestState === "success"
      ? t.requestAgain
      : requestState === "error"
        ? t.retry
        : t.request;
  const note = loading
    ? t.loading
    : requestState === "success"
      ? t.successNote
      : requestState === "error"
        ? t.error
        : t.requestNote;
  const displayedNumber = (value: string) => Number(value).toLocaleString(locale === "fa" ? "fa-IR" : "en-US");
  const ganjoorUrl = record ? "https://ganjoor.net/hafez/ghazal/sh" + record.value : "";

  return (
    <div className={"app-shell " + (locale === "fa" ? "locale-fa" : "locale-en")} lang={locale} dir={locale === "fa" ? "rtl" : "ltr"}>
      <div className="ambient ambient-one" aria-hidden="true" />
      <div className="ambient ambient-two" aria-hidden="true" />
      <header className="topbar">
        <a className="brand" href="/" aria-label="Qrypt Hafez">
          <span className="brand-mark"><Icon name="spark" /></span>
          <span className="brand-type"><strong>QRYPT</strong><small>{t.brandSubtitle}</small></span>
        </a>
        <div className="topbar-actions">
          <span className="source-chip"><i />{t.source}</span>
          <button type="button" className="language-toggle" onClick={() => setLocale((current) => current === "fa" ? "en" : "fa")} aria-label={locale === "fa" ? "Switch to English" : "تغییر زبان به فارسی"}>
            <Icon name="globe" />
            <span>{t.language}</span>
          </button>
        </div>
      </header>

      <main className="page-main">
        <section className="hero-card" aria-labelledby="page-title">
          <div className="card-overline">
            <span><Icon name="spark" />{t.eyebrow}</span>
            <span className="range-label">{itemCount} {locale === "fa" ? "غزل" : "ghazals"}</span>
          </div>

          <div className="hero-copy">
            <div className="hafez-calligraphy" lang="fa" dir="rtl">حافظ</div>
            <h1 id="page-title">{t.title}</h1>
            <p>{t.subtitle}</p>
          </div>

          <div className={"number-stage state-" + requestState} aria-live="polite" aria-atomic="true">
            <div className="number-orbit orbit-one" aria-hidden="true" />
            <div className="number-orbit orbit-two" aria-hidden="true" />
            <div className="number-disc">
              <span className="disc-kicker">{requestState === "success" ? t.ganjoorLabel : "QRYPT · QUANTUM ENTROPY"}</span>
              <span className={"draw-number" + (record && record.value.length > 6 ? " draw-number-long" : "")}>
                {record ? displayedNumber(record.value) : loading ? <span className="loading-dots"><i /><i /><i /></span> : "—"}
              </span>
              <span className="disc-caption">{requestState === "success" ? t.range : loading ? t.loading : requestState === "error" ? t.error : t.idle}</span>
            </div>
          </div>

          {record ? (
            <div className="ganjoor-result">
              <span>{t.ganjoorLabel}</span>
              <a href={ganjoorUrl} target="_blank" rel="noopener noreferrer">
                <strong>{t.ganjoorLink} {displayedNumber(record.value)} {t.onGanjoor}</strong>
                <Icon name="external" />
              </a>
            </div>
          ) : null}

          <div className="draw-actions">
            <button type="button" className="primary-button" onClick={requestSelection} disabled={loading} aria-busy={loading}>
              <span>{buttonLabel}</span>
              <Icon name="arrow" />
            </button>
            {record ? (
              <button type="button" className="copy-button" onClick={copyNumber}>
                <Icon name={copyState === "copied" ? "check" : "copy"} />
                <span>{copyState === "copied" ? t.copied : copyState === "error" ? t.copyError : t.copy}</span>
              </button>
            ) : null}
            <p className={"request-note" + (requestState === "error" ? " error-note" : "")}>{requestState === "error" ? error : note}</p>
          </div>

          <div className="trust-row">
            <span><Icon name="shield" />{t.sourceDetail}</span>
            <span>{t.range}</span>
          </div>
        </section>

        <section className={"audit-panel" + (auditOpen ? " audit-open" : "")}>
          <button type="button" className="audit-trigger" onClick={() => setAuditOpen((open) => !open)} aria-expanded={auditOpen} aria-controls="selection-audit">
            <span className="audit-icon"><Icon name="shield" /></span>
            <span className="audit-heading"><strong>{t.science}</strong><small>{t.scienceSub}</small></span>
            <span className={"audit-status status-" + requestState}>{requestState === "success" ? t.statusSuccess : requestState === "loading" ? t.statusLoading : requestState === "error" ? t.statusError : t.statusIdle}</span>
            <Icon name="chevron" className="audit-chevron" />
          </button>
          <div id="selection-audit" className="audit-content" hidden={!auditOpen}>
            <ScientificParameterMatrix itemCount={itemCount} interfaceKind={interfaceKind} smallBlockMode={smallBlockMode} locale={locale} />
            <div className="record-heading">{locale === "fa" ? "گزارش همین انتخاب" : "RECORD FOR THIS DRAW"}</div>
            {!record ? (
              <p className="empty-audit">{t.labels.emptyAudit}</p>
            ) : (
              <>
                <dl className="audit-grid">
                  <AuditRow label={t.labels.provider}>{record.providerName}</AuditRow>
                  <AuditRow label={t.labels.interface}>{record.interfaceName}</AuditRow>
                  <AuditRow label={t.labels.timestamp}>{formatUtc(record.requestTimestamp, locale)}</AuditRow>
                  <AuditRow label={t.labels.completed}>{formatUtc(record.completedTimestamp, locale)}</AuditRow>
                  <AuditRow label={t.labels.received}>{record.totalBytesReceived.toLocaleString(locale === "fa" ? "fa-IR" : "en-US")} bytes</AuditRow>
                  <AuditRow label={t.labels.consumed}>{record.bytesConsumed} bytes</AuditRow>
                  <AuditRow label={t.labels.discarded}>{record.bytesDiscarded} bytes</AuditRow>
                  <AuditRow label={t.labels.entropySize}>{record.entropyBits} bits</AuditRow>
                  <AuditRow label={t.labels.outcomesShort}>1–{record.itemCount}</AuditRow>
                  <AuditRow label={t.labels.selected}>{displayedNumber(record.value)}</AuditRow>
                  <AuditRow label={t.labels.rejections}>{record.rejectionCount}</AuditRow>
                  <AuditRow label={t.labels.requests}>{record.requestCount}</AuditRow>
                  <AuditRow label={t.labels.genuine}>{locale === "fa" ? "بله · پاسخ معتبر Qrypt" : "Yes · validated Qrypt response"}</AuditRow>
                  <AuditRow label={t.labels.audit}>{record.auditPersisted ? (locale === "fa" ? "ذخیره شد" : "Saved") : (locale === "fa" ? "فقط در همین نشست" : "Session only")}</AuditRow>
                  <AuditRow label={t.labels.algorithm} wide><span dir="ltr" className="technical-value">{record.algorithm}</span></AuditRow>
                </dl>
                <p className="record-caveat">{t.labels.sourceStatement}</p>
              </>
            )}
            <p className="interface-footnote">{interfaceLabel} · {smallBlockMode ? "2-byte blocks" : "legacy 1 KiB blocks"}</p>
          </div>
        </section>
      </main>

      <footer className="page-footer">
        <span>QRYPT <i>×</i> HAFEZ</span>
        <span>{t.footer}</span>
        <a href="https://ganjoor.net/hafez/ghazal" target="_blank" rel="noopener noreferrer">{t.footerLink}<Icon name="external" /></a>
      </footer>
    </div>
  );
}
