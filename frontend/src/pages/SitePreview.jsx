import { useEffect, useState } from "react";
import { themeVars, loadFont } from "../lib/site";
import { SiteHeader, SiteFooter } from "../components/site/PublicLayout";
import { PageRenderer } from "../components/site/Sections";

export default function SitePreview() {
  const [state, setState] = useState(null);
  useEffect(() => {
    const onMsg = (e) => {
      if ((window.location.origin !== "null" && e.origin !== window.location.origin) || e.data?.type !== "me-preview") return;
      setState(e.data);
      loadFont(e.data.draft.settings.theme?.headingFont);
      loadFont(e.data.draft.settings.theme?.bodyFont);
      if (e.data.scrollTo) document.querySelector(`[data-testid$="-${e.data.scrollTo}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("message", onMsg);
    const targetOrigin = window.location.origin === "null" ? "*" : window.location.origin;
    window.parent?.postMessage({ type: "me-preview-ready" }, targetOrigin);
    return () => window.removeEventListener("message", onMsg);
  }, []);
  if (!state) return <div className="min-h-screen flex items-center justify-center text-[#D4AF37] font-display text-4xl">Σ</div>;
  const { draft, slug } = state;
  const page = draft.pages.find((p) => p.slug === slug) || draft.pages[0];
  const s = draft.settings;
  return (
    <div style={{ ...themeVars(s.theme), background: "var(--me-navy)", color: "var(--me-text)", fontFamily: "var(--me-body-font)" }} className="min-h-screen relative" onClickCapture={(e) => { if (e.target.closest("a")) e.preventDefault(); }}>
      <SiteHeader settings={s} pages={draft.pages.filter((p) => p.published)} preview />
      <PageRenderer page={page} settings={s} />
      <SiteFooter settings={s} pages={draft.pages.filter((p) => p.published)} />
    </div>
  );
}
