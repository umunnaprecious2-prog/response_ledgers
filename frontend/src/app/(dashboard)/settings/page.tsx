"use client";

import { useState } from "react";

type Section = "general" | "zendesk" | "scoring" | "notifications" | "security";

const SECTIONS: { id: Section; label: string; icon: string }[] = [
  { id: "general",       label: "General",        icon: "⚙️" },
  { id: "zendesk",       label: "Zendesk",         icon: "🔗" },
  { id: "scoring",       label: "Scoring Rules",   icon: "🎯" },
  { id: "notifications", label: "Notifications",   icon: "🔔" },
  { id: "security",      label: "Security",        icon: "🔒" },
];

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!on)}
      className="relative h-6 w-11 rounded-full transition-colors"
      style={{ background: on ? "#00D48C" : "#1E2D42" }}>
      <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform"
        style={{ transform: on ? "translateX(22px)" : "translateX(2px)" }} />
    </button>
  );
}

function SaveBar({ onSave }: { onSave: () => void }) {
  return (
    <div className="flex items-center justify-end gap-3 border-t border-[#1E2D42] bg-[#0F1521] px-6 py-4">
      <button className="rounded-lg border border-[#1E2D42] px-4 py-2 text-sm text-[#94A3B8] transition-colors hover:bg-[#131929]">
        Cancel
      </button>
      <button onClick={onSave}
        className="rounded-lg px-5 py-2 text-sm font-semibold transition-opacity hover:opacity-90"
        style={{ background: "#00D48C", color: "#061510" }}>
        Save Changes
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [activeSection, setActiveSection] = useState<Section>("general");
  const [saved, setSaved] = useState(false);

  // General
  const [orgName, setOrgName] = useState("FinCore Support");
  const [timezone, setTimezone] = useState("UTC+0");
  const [language, setLanguage] = useState("English");

  // Zendesk
  const [subdomain, setSubdomain] = useState("responseledger");
  const [webhookEnabled, setWebhookEnabled] = useState(true);
  const [syncPriority, setSyncPriority] = useState(true);
  const [addInternalNote, setAddInternalNote] = useState(true);

  // Scoring
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiCap, setAiCap] = useState("0.3");
  const [stateMultiplierMax, setStateMultiplierMax] = useState("1.5");
  const [fallbackRulesOnly, setFallbackRulesOnly] = useState(true);
  const [financialThreshold, setFinancialThreshold] = useState("1000");

  // Notifications
  const [criticalAlert, setCriticalAlert] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [notifEmail, setNotifEmail] = useState("umunnaprecious2@gmail.com");

  // Security
  const [jwtExpiry, setJwtExpiry] = useState("60");
  const [requireSupervisor, setRequireSupervisor] = useState(true);
  const [auditRetention, setAuditRetention] = useState("365");

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const inputCls = "w-full rounded-lg border border-[#1E2D42] bg-[#0F1521] px-3 py-2 text-sm text-[#F1F5F9] outline-none transition-colors focus:border-[#00D48C]";
  const labelCls = "block text-sm font-medium text-[#94A3B8]";
  const rowCls   = "flex items-center justify-between py-3 border-b border-[#1E2D42]";

  return (
    <div className="flex h-full">
      {/* Sidebar */}
      <aside className="w-52 shrink-0 border-r border-[#1E2D42] bg-[#0F1521] py-4">
        <p className="mb-2 px-4 text-xs font-semibold uppercase tracking-widest text-[#64748B]">Settings</p>
        <nav className="space-y-0.5 px-2">
          {SECTIONS.map(({ id, label, icon }) => (
            <button key={id} onClick={() => setActiveSection(id)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-all"
              style={{
                background: activeSection === id ? "#0A2A1E" : "transparent",
                color: activeSection === id ? "#34EFA8" : "#94A3B8",
                border: activeSection === id ? "1px solid #00D48C30" : "1px solid transparent",
              }}>
              <span>{icon}</span>
              {label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Toast */}
        {saved && (
          <div className="absolute right-8 top-6 z-50 rounded-xl border border-[#00D48C40] bg-[#0A2A1E] px-5 py-3 text-sm font-semibold text-[#34EFA8] shadow-xl">
            ✓ Settings saved successfully
          </div>
        )}

        <div className="flex-1 overflow-auto">
          {/* ── General ─────────────────────────────────── */}
          {activeSection === "general" && (
            <div className="mx-auto max-w-2xl px-8 py-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#F1F5F9]">General Settings</h2>
                <p className="text-sm text-[#64748B]">Organisation-level configuration</p>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6 space-y-5">
                <div>
                  <label className={labelCls}>Organisation Name</label>
                  <input value={orgName} onChange={e => setOrgName(e.target.value)} className={`${inputCls} mt-1`} />
                </div>
                <div>
                  <label className={labelCls}>Timezone</label>
                  <select value={timezone} onChange={e => setTimezone(e.target.value)}
                    className={`${inputCls} mt-1`}>
                    {["UTC+0", "UTC+1", "UTC+2", "UTC+3", "UTC+8", "UTC-5", "UTC-8"].map(z => (
                      <option key={z}>{z}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Language</label>
                  <select value={language} onChange={e => setLanguage(e.target.value)}
                    className={`${inputCls} mt-1`}>
                    {["English", "French", "Spanish", "German"].map(l => (
                      <option key={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
                <p className="mb-1 text-sm font-semibold text-[#F1F5F9]">Environment</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="rounded-full px-3 py-1 text-xs font-bold"
                    style={{ background: "#00D48C20", color: "#00D48C" }}>● development</span>
                  <span className="text-xs text-[#64748B]">Backend: http://localhost:8000</span>
                </div>
              </div>
            </div>
          )}

          {/* ── Zendesk ─────────────────────────────────── */}
          {activeSection === "zendesk" && (
            <div className="mx-auto max-w-2xl px-8 py-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#F1F5F9]">Zendesk Integration</h2>
                <p className="text-sm text-[#64748B]">Webhook and API configuration</p>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6 space-y-5">
                <div>
                  <label className={labelCls}>Zendesk Subdomain</label>
                  <div className="mt-1 flex items-center gap-2">
                    <input value={subdomain} onChange={e => setSubdomain(e.target.value)} className={`${inputCls} flex-1`} />
                    <span className="text-sm text-[#64748B]">.zendesk.com</span>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Webhook Endpoint</label>
                  <input readOnly value="http://localhost:8000/api/v1/webhooks/zendesk"
                    className={`${inputCls} mt-1 cursor-default text-[#64748B]`} />
                  <p className="mt-1 text-xs text-[#64748B]">Copy this URL into your Zendesk trigger</p>
                </div>
                <div className={rowCls}>
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">Webhook Enabled</p>
                    <p className="text-xs text-[#64748B]">Receive scoring events from Zendesk triggers</p>
                  </div>
                  <Toggle on={webhookEnabled} onChange={setWebhookEnabled} />
                </div>
                <div className={rowCls}>
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">Sync Priority Field</p>
                    <p className="text-xs text-[#64748B]">Update Zendesk ticket priority after scoring</p>
                  </div>
                  <Toggle on={syncPriority} onChange={setSyncPriority} />
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">Add Internal Note</p>
                    <p className="text-xs text-[#64748B]">Post scoring metadata as internal note (no complaint text)</p>
                  </div>
                  <Toggle on={addInternalNote} onChange={setAddInternalNote} />
                </div>
              </div>
              <div className="rounded-2xl border border-[#00D48C30] bg-[#0A2A1E] p-5">
                <p className="mb-1 text-sm font-semibold text-[#34EFA8]">Connection Status</p>
                <div className="flex items-center gap-2 mt-2">
                  <span className="h-2 w-2 rounded-full bg-[#00D48C]" />
                  <span className="text-sm text-[#94A3B8]">Connected to responseledger.zendesk.com</span>
                </div>
              </div>
            </div>
          )}

          {/* ── Scoring Rules ────────────────────────────── */}
          {activeSection === "scoring" && (
            <div className="mx-auto max-w-2xl px-8 py-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#F1F5F9]">Scoring Rules</h2>
                <p className="text-sm text-[#64748B]">Configure AI bounds, guardrails, and rule weights</p>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6 space-y-5">
                <div className={rowCls}>
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">AI Scoring Enabled</p>
                    <p className="text-xs text-[#64748B]">Use OpenAI classifier for score adjustment</p>
                  </div>
                  <Toggle on={aiEnabled} onChange={setAiEnabled} />
                </div>
                <div>
                  <label className={labelCls}>AI Adjustment Cap (±)</label>
                  <input type="number" step="0.1" min="0.1" max="0.5" value={aiCap}
                    onChange={e => setAiCap(e.target.value)} className={`${inputCls} mt-1`} />
                  <p className="mt-1 text-xs text-[#64748B]">Max adjustment OpenAI can apply to base rule score</p>
                </div>
                <div>
                  <label className={labelCls}>State Multiplier Max</label>
                  <input type="number" step="0.1" min="1.0" max="2.0" value={stateMultiplierMax}
                    onChange={e => setStateMultiplierMax(e.target.value)} className={`${inputCls} mt-1`} />
                </div>
                <div>
                  <label className={labelCls}>Financial Threshold ($)</label>
                  <input type="number" min="0" value={financialThreshold}
                    onChange={e => setFinancialThreshold(e.target.value)} className={`${inputCls} mt-1`} />
                  <p className="mt-1 text-xs text-[#64748B]">Tickets above this amount trigger financial guardrail</p>
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">Rule-Only Fallback</p>
                    <p className="text-xs text-[#64748B]">Fall back to rules if AI is unavailable</p>
                  </div>
                  <Toggle on={fallbackRulesOnly} onChange={setFallbackRulesOnly} />
                </div>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
                <p className="mb-4 text-sm font-semibold text-[#F1F5F9]">Rule Weights</p>
                <div className="space-y-4">
                  {[
                    { rule: "Financial Threshold", weight: 0.40, color: "#EF4444" },
                    { rule: "Regulatory Compliance", weight: 0.35, color: "#A855F7" },
                    { rule: "Account Access", weight: 0.30, color: "#F59E0B" },
                    { rule: "Billing Dispute", weight: 0.25, color: "#3B82F6" },
                    { rule: "Repeat Complaint", weight: 0.20, color: "#00D48C" },
                    { rule: "General Inquiry", weight: 0.05, color: "#64748B" },
                  ].map(({ rule, weight, color }) => (
                    <div key={rule} className="flex items-center gap-4">
                      <span className="w-40 text-xs text-[#94A3B8]">{rule}</span>
                      <div className="flex-1 h-1.5 rounded-full bg-[#1E2D42]">
                        <div className="h-full rounded-full" style={{ width: `${weight * 200}%`, background: color }} />
                      </div>
                      <span className="w-8 text-right text-xs font-bold" style={{ color }}>{weight}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-xs text-[#64748B]">To change weights, create a new Policy Version from the Policies page</p>
              </div>
            </div>
          )}

          {/* ── Notifications ────────────────────────────── */}
          {activeSection === "notifications" && (
            <div className="mx-auto max-w-2xl px-8 py-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#F1F5F9]">Notifications</h2>
                <p className="text-sm text-[#64748B]">Configure alert notifications</p>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6 space-y-1">
                {[
                  { label: "Critical Ticket Alert",  sub: "Alert when a ticket scores CRITICAL",  on: criticalAlert,      set: setCriticalAlert },
                  { label: "Email Notifications",    sub: "Receive alerts by email",              on: emailNotifications, set: setEmailNotifications },
                ].map(({ label, sub, on, set }) => (
                  <div key={label} className={rowCls}>
                    <div>
                      <p className="text-sm font-medium text-[#F1F5F9]">{label}</p>
                      <p className="text-xs text-[#64748B]">{sub}</p>
                    </div>
                    <Toggle on={on} onChange={set} />
                  </div>
                ))}
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6">
                <label className={labelCls}>Notification Email</label>
                <input value={notifEmail} onChange={e => setNotifEmail(e.target.value)} className={`${inputCls} mt-1`} />
              </div>
            </div>
          )}

          {/* ── Security ─────────────────────────────────── */}
          {activeSection === "security" && (
            <div className="mx-auto max-w-2xl px-8 py-8 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#F1F5F9]">Security</h2>
                <p className="text-sm text-[#64748B]">JWT, supervisor approvals, and audit retention</p>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6 space-y-5">
                <div>
                  <label className={labelCls}>JWT Expiration (minutes)</label>
                  <input type="number" min="15" max="1440" value={jwtExpiry}
                    onChange={e => setJwtExpiry(e.target.value)} className={`${inputCls} mt-1`} />
                </div>
                <div>
                  <label className={labelCls}>Audit Log Retention (days)</label>
                  <input type="number" min="30" value={auditRetention}
                    onChange={e => setAuditRetention(e.target.value)} className={`${inputCls} mt-1`} />
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-[#F1F5F9]">Require Supervisor Approval for Downgrades</p>
                    <p className="text-xs text-[#64748B]">Downgrade requests must be approved by a supervisor</p>
                  </div>
                  <Toggle on={requireSupervisor} onChange={setRequireSupervisor} />
                </div>
              </div>
              <div className="rounded-2xl border border-[#1E2D42] bg-[#131929] p-6 space-y-3">
                <p className="text-sm font-semibold text-[#F1F5F9]">Compliance Certifications</p>
                {["SOC 2 Type II", "GDPR Article 25", "PCI DSS Level 1", "ISO 27001"].map((cert) => (
                  <div key={cert} className="flex items-center gap-2 text-sm">
                    <span className="text-[#00D48C]">✓</span>
                    <span className="text-[#94A3B8]">{cert}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <SaveBar onSave={handleSave} />
      </div>
    </div>
  );
}
