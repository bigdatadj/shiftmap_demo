// ko/en labels for workforce days, blocks, roles and insights.
import { useT } from "../i18n";
import type { Insight } from "./scheduler";
import { DAYS, ROLE_KO, SKILL_KO, blockById, fmtHour, type DayKey, type Role, type SkillLevel } from "./types";

export function useWorkforceLabels() {
  const { lang, t } = useT();
  const ko = lang === "ko";
  const dayName = (d: DayKey) => { const x = DAYS.find((y) => y.key === d)!; return ko ? x.ko : x.en; };
  const dayShort = (d: DayKey) => { const x = DAYS.find((y) => y.key === d)!; return ko ? x.shortKo : x.shortEn; };
  const blockName = (id: string) => { const b = blockById(id); return ko ? b.ko : b.en; };
  const range = (id: string) => { const b = blockById(id); return `${fmtHour(b.start)}–${fmtHour(b.end)}`; };
  const role = (r: string) => (ko ? ROLE_KO[r as Role] ?? r : r);
  const skill = (s: string) => (ko ? SKILL_KO[s as SkillLevel] ?? s : s);
  const insight = (i: Insight) => {
    switch (i.kind) {
      case "short": return { title: t("insightShort", { day: dayName(i.day!), range: range(i.blockId!) }), detail: i.coverName ? t("insightCover", { n: i.shortBy!, name: i.coverName }) : t("insightHire", { n: i.shortBy! }) };
      case "noRole": return { title: t("insightNoRole", { day: dayName(i.day!), block: blockName(i.blockId!), role: role(i.role!) }) };
      case "max": return { title: t("insightMax", { name: i.name!, h: i.hours! }) };
      case "low": return { title: t("insightLow", { name: i.name!, h: i.hours!, p: i.preferred! }) };
      case "ok": return { title: t("insightOk") };
    }
  };
  return { dayName, dayShort, blockName, range, role, skill, insight };
}

