"use client";

import { Bell, Download, Keyboard, Palette, RotateCcw, Sparkles, Trash2, Upload, Plus } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Segmented } from "@/components/ui/Segmented";
import { SHORTCUTS } from "@/hooks/useHotkeys";
import { todayISO } from "@/lib/time";
import { CATEGORY_COLORS } from "@/store/defaults";
import { useSettings, type ThemePreference } from "@/store/settings";
import { useTaskStore } from "@/store/tasks";
import { toast } from "@/store/toasts";
import { useUI } from "@/store/ui";
import { cn } from "@/lib/cn";
import { downloadBackup, importBackup } from "./backup";

const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="px-5 py-4">
      <h3 className="mb-3 flex items-center gap-2 text-[13px] font-semibold uppercase tracking-wide text-muted">{icon}{title}</h3>
      <div className="flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[14px]">{label}</span>
      {children}
    </div>
  );
}

const subscribePerm = (cb: () => void) => {
  window.addEventListener("focus", cb);
  return () => window.removeEventListener("focus", cb);
};
const getPerm = () => (typeof Notification === "undefined" ? "unsupported" : Notification.permission);

export function SettingsSheet() {
  const open = useUI((s) => s.settingsOpen);
  const setOpen = useUI((s) => s.setSettingsOpen);
  const s = useSettings();
  const store = useTaskStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [newCat, setNewCat] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [permTick, setPermTick] = useState(0);
  const perm = useSyncExternalStore(subscribePerm, getPerm, () => "default");

  const requestPerm = async () => {
    if (typeof Notification === "undefined") return;
    const r = await Notification.requestPermission();
    setPermTick(permTick + 1);
    toast({ title: r === "granted" ? "Notifications on" : "Notifications blocked", description: r === "granted" ? "You'll get reminders while Dayflow is open." : "You can still see in-app reminders." });
  };

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Settings">
      <div className="divide-y hairline" key={permTick}>
        <Section icon={<Palette size={14} />} title="Appearance">
          <Row label="Theme">
            <Segmented<ThemePreference>
              size="sm"
              value={s.theme}
              onChange={s.setTheme}
              options={[{ value: "system", label: "Auto" }, { value: "light", label: "Light" }, { value: "dark", label: "Dark" }]}
            />
          </Row>
          <Row label="Time format">
            <Segmented size="sm" value={s.hour12 ? "12" : "24"} onChange={(v) => s.setHour12(v === "12")} options={[{ value: "12", label: "12h" }, { value: "24", label: "24h" }]} />
          </Row>
        </Section>

        <Section icon={<RotateCcw size={14} />} title="Calendar">
          <Row label="Week starts on">
            <Segmented
              size="sm"
              value={String(s.weekStartsOn) as "0" | "1" | "6"}
              onChange={(v) => s.setWeekStartsOn(Number(v) as 0 | 1 | 6)}
              options={[{ value: "6", label: "Sat" }, { value: "0", label: "Sun" }, { value: "1", label: "Mon" }]}
            />
          </Row>
          <div>
            <p className="mb-2 text-[14px]">Work days <span className="text-[12px] text-muted">(used by “Work days” repeat)</span></p>
            <div className="flex gap-1.5">
              {DAY_LETTERS.map((l, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={DAY_NAMES[i]}
                  aria-pressed={s.workDays.includes(i)}
                  onClick={() => s.toggleWorkDay(i)}
                  className={cn(
                    "grid h-9 w-9 place-items-center rounded-full text-[13px] font-semibold transition",
                    s.workDays.includes(i) ? "bg-ios-blue text-white" : "bg-black/5 text-muted dark:bg-white/10",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section icon={<Bell size={14} />} title="Reminders">
          <Row label="System notifications">
            {perm === "granted" ? (
              <span className="text-[13px] font-semibold text-ios-green">On</span>
            ) : perm === "denied" ? (
              <span className="text-[12px] text-muted">Blocked in browser settings</span>
            ) : perm === "unsupported" ? (
              <span className="text-[12px] text-muted">Not supported here</span>
            ) : (
              <button type="button" onClick={requestPerm} className="rounded-full bg-ios-blue px-3 py-1.5 text-[13px] font-semibold text-white">Enable</button>
            )}
          </Row>
          <p className="text-[12px] text-muted">Reminders fire while Dayflow is open in a tab or installed as an app. On iPhone, add it to the Home Screen first.</p>
        </Section>

        <Section icon={<span className="block h-3 w-3 rounded-full bg-gradient-to-br from-ios-blue to-ios-purple" />} title="Categories">
          {store.categories.map((c) => (
            <div key={c.id} className="flex items-center gap-2">
              <button
                type="button"
                aria-label={`Change color of ${c.name}`}
                onClick={() => {
                  const i = CATEGORY_COLORS.indexOf(c.color);
                  store.updateCategory(c.id, { color: CATEGORY_COLORS[(i + 1) % CATEGORY_COLORS.length] });
                }}
                className="h-6 w-6 shrink-0 rounded-full shadow-inner ring-2 ring-white/60"
                style={{ background: c.color }}
              />
              <input
                defaultValue={c.name}
                aria-label="Category name"
                onBlur={(e) => e.target.value.trim() && store.updateCategory(c.id, { name: e.target.value.trim() })}
                className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 text-[14px] outline-none focus:bg-black/5 dark:focus:bg-white/10"
              />
              <button
                type="button"
                aria-label={`Delete ${c.name}`}
                disabled={store.categories.length <= 1}
                onClick={() => store.deleteCategory(c.id)}
                className="text-muted hover:text-ios-red disabled:opacity-30"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCat.trim()) return;
              store.addCategory(newCat);
              setNewCat("");
            }}
            className="flex items-center gap-2"
          >
            <Plus size={16} className="text-ios-blue" />
            <input
              value={newCat}
              onChange={(e) => setNewCat(e.target.value)}
              placeholder="New category"
              aria-label="New category"
              className="min-w-0 flex-1 rounded-lg bg-black/5 px-2 py-1.5 text-[14px] outline-none dark:bg-white/10"
            />
          </form>
        </Section>

        <Section icon={<Download size={14} />} title="Data">
          <p className="text-[12px] text-muted">Everything is stored on this device. Export a backup to move it or keep it safe.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadBackup} className="flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-2 text-[13px] font-semibold dark:bg-white/10"><Download size={14} />Export</button>
            <button type="button" onClick={() => fileRef.current?.click()} className="flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-2 text-[13px] font-semibold dark:bg-white/10"><Upload size={14} />Import</button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importBackup(f);
                e.target.value = "";
              }}
            />
            {!store.tasks.length && (
              <button type="button" onClick={() => { useTaskStore.setState({ seeded: false }); store.seedDemo(todayISO()); }} className="flex items-center gap-1.5 rounded-full bg-black/5 px-3 py-2 text-[13px] font-semibold dark:bg-white/10"><Sparkles size={14} />Load sample day</button>
            )}
            {!confirmClear ? (
              <button type="button" onClick={() => setConfirmClear(true)} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-ios-red hover:bg-ios-red/10"><Trash2 size={14} />Clear all</button>
            ) : (
              <button
                type="button"
                onClick={() => { store.clearAll(); setConfirmClear(false); toast({ title: "All tasks cleared" }); }}
                className="rounded-full bg-ios-red px-3 py-2 text-[13px] font-semibold text-white"
              >
                Tap again to delete everything
              </button>
            )}
          </div>
        </Section>

        <Section icon={<Keyboard size={14} />} title="Keyboard shortcuts">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[13px]">
            {SHORTCUTS.map(([k, v]) => (
              <div key={k} className="contents">
                <dt><kbd className="rounded-md bg-black/5 px-1.5 py-0.5 font-mono text-[11.5px] dark:bg-white/10">{k}</kbd></dt>
                <dd className="text-muted">{v}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </div>
    </Sheet>
  );
}
