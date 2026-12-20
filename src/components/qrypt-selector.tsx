"use client";

import { useEffect, useRef, useState } from "react";
import type { SelectionRecordDTO } from "@/lib/api-types";
import { ALGORITHM } from "@/lib/selection";
import {
  BrandSeal,
  GoldIcon,
  Medallion,
  MinakariBackground,
  OrnamentalDivider,
  SideAnnotation,
} from "./ornaments";

type RequestState = "idle" | "loading" | "success" | "error";
type CopyState = "idle" | "copied" | "error";

interface QryptSelectorProps {
  itemCount: string;
  interfaceKind: "cloud" | "appliance";
  interfaceLabel: string;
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
    return (
      selected >= 1n &&
      selected <= count &&
      record.totalBytesReceived >= 16 &&
      record.bytesConsumed === record.requestCount * 16 &&
      record.bytesDiscarded >= 0 &&
      record.totalBytesReceived === record.bytesConsumed + record.bytesDiscarded &&
      record.entropyBits === 128 &&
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

function formatUtc(value: string): string {
  return `${new Date(value).toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

function AuditRow({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`audit-row ${wide ? "audit-row-wide" : ""}`}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export default function QryptSelector({ itemCount, interfaceKind, interfaceLabel }: QryptSelectorProps) {
  const [requestState, setRequestState] = useState<RequestState>("idle");
  const [record, setRecord] = useState<SelectionRecordDTO | null>(null);
  const [error, setError] = useState("");
  const [auditOpen, setAuditOpen] = useState(false);
  const [copyState, setCopyState] = useState<CopyState>("idle");
  const requestLock = useRef(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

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
      if (!response.ok) {
        const message = typeof body === "object" && body !== null && "error" in body && typeof body.error === "string"
          ? body.error
          : "The Qrypt request could not be completed. No local fallback was used.";
        throw new Error(message);
      }
      if (!isSelectionRecord(body)) {
        throw new Error("The selection response failed validation. No number is displayed; please try again.");
      }
      setRecord(body);
      setRequestState("success");
    } catch (caught) {
      setRecord(null);
      setError(caught instanceof Error ? caught.message : "The selection failed. No local random fallback was used.");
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
    ? "Requesting entropy"
    : requestState === "success"
      ? "Select another number"
      : requestState === "error"
        ? "Retry selection"
        : "Request a number";

  const note = loading
    ? "A fresh Qrypt request is in progress"
    : requestState === "success"
      ? "Qrypt provider output · No local random fallback"
      : requestState === "error"
        ? "No number was selected · You can safely retry"
        : `Uniform across 1–${itemCount} · Fresh entropy every time`;

  return (
    <div className="artifact-shell">
      <MinakariBackground />
      <div className="artifact-frame" aria-hidden="true" />

      <header className="artifact-header">
        <div className="brand-lockup">
          <BrandSeal className="brand-seal" />
          <div>
            <div className="brand-name">QRYPT</div>
            <div className="brand-subtitle">QUANTUM HAFEZ · NUMBER SELECTOR</div>
          </div>
        </div>
        <div className="header-edition" aria-hidden="true">
          <span /> MINAKARI EDITION <span />
        </div>
        <div className="entropy-mark">
          <div className="entropy-mark-value">128 <span>BIT</span></div>
          <div className="entropy-mark-label"><i /> QUANTUM ENTROPY</div>
        </div>
      </header>

      <main className="artifact-main">
        <SideAnnotation side="left" eyebrow="I · THE SOURCE" title="Quantum entropy" detail="Qrypt · genuine provider output" />
        <SideAnnotation side="right" eyebrow="II · THE METHOD" title="Unbiased by design" detail="Big-endian · rejection sampling" />

        <section className="selection-composition" aria-labelledby="selection-title">
          <div className="title-block">
            <div className="persian-word" lang="fa" dir="rtl">حافظ</div>
            <h1 id="selection-title">The Hafez Selection</h1>
            <p>One integer from 1 to {itemCount}, drawn from quantum uncertainty.</p>
          </div>

          <div className={`medallion-wrap state-${requestState}`} aria-live="polite" aria-atomic="true">
            <Medallion>
              {requestState === "success" && record ? (
                <span
                  key={`${record.value}-${record.requestTimestamp}`}
                  className={`selected-number ${record.value.length > 6 ? "selected-number-long" : ""}`}
                  aria-label={`Selected number ${record.value}`}
                >
                  {record.value}
                </span>
              ) : loading ? (
                <div className="medallion-message loading-message">
                  <span className="entropy-spinner" aria-hidden="true"><i /><i /><i /></span>
                  <span className="medallion-kicker">CONSULTING QRYPT</span>
                  <span className="medallion-copy">Requesting fresh entropy</span>
                </div>
              ) : (
                <div className="medallion-message idle-message">
                  <BrandSeal className="idle-seal" />
                  <span className="medallion-kicker">{requestState === "error" ? "SELECTION UNAVAILABLE" : "AWAITING ENTROPY"}</span>
                  <span className="medallion-copy">{requestState === "error" ? "No number was drawn" : "Your number awaits"}</span>
                </div>
              )}
            </Medallion>
          </div>

          <div className="action-area">
            <button
              type="button"
              className="primary-action"
              onClick={requestSelection}
              disabled={loading}
              aria-busy={loading}
              aria-describedby="request-note"
            >
              <span className="button-gem" aria-hidden="true" />
              <span>{buttonLabel}</span>
              <GoldIcon name={requestState === "error" || requestState === "success" ? "refresh" : "arrow"} className={`button-icon ${loading ? "button-icon-loading" : ""}`} />
            </button>
            <p id="request-note" className={`request-note ${requestState === "error" ? "request-note-error" : ""}`}>{note}</p>

            {requestState === "success" && record ? (
              <button type="button" className="copy-action" onClick={copyNumber} aria-label={`Copy selected number ${record.value}`}>
                <GoldIcon name={copyState === "copied" ? "check" : "copy"} className="copy-icon" />
                <span aria-live="polite">
                  {copyState === "copied" ? "Number copied" : copyState === "error" ? "Copy unavailable" : "Copy number"}
                </span>
              </button>
            ) : null}

            {requestState === "error" ? (
              <div className="error-message" role="alert">
                <span className="error-ornament" aria-hidden="true">◆</span>
                <p>{error}</p>
              </div>
            ) : null}
          </div>

          <section className={`audit-panel ${auditOpen ? "audit-open" : ""}`} aria-label="Scientific selection details">
            <button
              type="button"
              className="audit-trigger"
              onClick={() => setAuditOpen((open) => !open)}
              aria-expanded={auditOpen}
              aria-controls="selection-audit"
            >
              <span className="audit-shield"><GoldIcon name="shield" /></span>
              <span className="audit-heading">
                <span>Selection record</span>
                <small>Method, entropy &amp; audit details</small>
              </span>
              <span className={`audit-status status-${requestState}`}>
                {requestState === "success" ? "Qrypt output received" : requestState === "loading" ? "Request in progress" : requestState === "error" ? "No selection recorded" : "Method & audit"}
              </span>
              <GoldIcon name="chevron" className="audit-chevron" />
            </button>

            <div id="selection-audit" className="audit-content" hidden={!auditOpen}>
              <OrnamentalDivider className="audit-divider" />
              {!record ? (
                <div className="audit-empty">
                  <p>{loading ? "The record will appear only after Qrypt responds and a sample is accepted." : "No selection has been made in this session. The method below is used for every request."}</p>
                  <dl className="audit-grid">
                    <AuditRow label="Sampling algorithm" wide>{ALGORITHM}</AuditRow>
                    <AuditRow label="Eligible outcomes">1 through {itemCount}</AuditRow>
                    <AuditRow label="Entropy input">16 bytes · 128 bits per sample</AuditRow>
                    <AuditRow label="Configured interface">{interfaceLabel}</AuditRow>
                    <AuditRow label="Fallback">None — local random values are never used</AuditRow>
                  </dl>
                </div>
              ) : (
                <div className="audit-record">
                  <dl className="audit-grid">
                    <AuditRow label="Entropy provider">{record.providerName}</AuditRow>
                    <AuditRow label="Actual API interface">{record.interfaceName}</AuditRow>
                    <AuditRow label="Request timestamp">{formatUtc(record.requestTimestamp)}</AuditRow>
                    <AuditRow label="Completed timestamp">{formatUtc(record.completedTimestamp)}</AuditRow>
                    <AuditRow label="Total bytes received">{record.totalBytesReceived.toLocaleString("en-US")} bytes</AuditRow>
                    <AuditRow label="Bytes consumed">{record.bytesConsumed} bytes</AuditRow>
                    <AuditRow label="Remaining bytes discarded">{record.bytesDiscarded.toLocaleString("en-US")} bytes</AuditRow>
                    <AuditRow label="Entropy input size">{record.entropyBits} bits · 16 bytes per sample</AuditRow>
                    <AuditRow label="Eligible outcomes">1 through {record.itemCount}</AuditRow>
                    <AuditRow label="Selected index (1-based)">{record.value}</AuditRow>
                    <AuditRow label="Rejected samples">{record.rejectionCount}</AuditRow>
                    <AuditRow label="Qrypt requests">{record.requestCount}</AuditRow>
                    <AuditRow label="Provider-generated output">Yes — validated Qrypt response; no fallback</AuditRow>
                    <AuditRow label="Local audit record">{record.auditPersisted ? "Saved without raw entropy" : "Session only; local save unavailable"}</AuditRow>
                    <AuditRow label="Sampling algorithm" wide>{record.algorithm}</AuditRow>
                  </dl>
                  <p className="byte-explanation">
                    {interfaceKind === "cloud"
                      ? `Hosted cloud EaaS delivers 1,024-byte blocks. Exactly the first 16 bytes of each fresh block were consumed; all remaining bytes were discarded.`
                      : `The appliance was asked for one exact 16-byte block. Only those 16 bytes were consumed for each sample.`}
                  </p>
                  <p className="verification-note">
                    A successful response confirms provider output and schema validity. It is not independent verification of the entropy source, and no statistical test is claimed for this individual sample.
                  </p>
                </div>
              )}
            </div>
          </section>
        </section>
      </main>

      <footer className="artifact-footer">
        <span>LAPIS · TURQUOISE · GOLD</span>
        <OrnamentalDivider />
        <span className="footer-assurance"><GoldIcon name="shield" /> NO LOCAL RANDOM FALLBACK</span>
      </footer>
    </div>
  );
}
