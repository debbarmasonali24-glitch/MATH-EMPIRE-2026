import { useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useSite } from "../lib/site";
import { PageRenderer } from "../components/site/Sections";
import { HomeAiBotSection } from "../components/MathBot3DWidget";

export function applySeo(seo = {}, fallback = {}) {
  document.title = seo.title || fallback.title || "Math Empire";
  let m = document.querySelector('meta[name="description"]');
  if (!m) {
    m = document.createElement("meta");
    m.name = "description";
    document.head.appendChild(m);
  }
  m.content = seo.description || fallback.description || "";
}

export default function PublicPage() {
  const { slug = "home" } = useParams();
  const { site } = useSite();
  const page = site.pages.find((p) => p.slug === slug);
  useEffect(() => {
    if (page) applySeo(page.seo, site.settings.seo);
  }, [page, site]);
  if (!page) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-6 pt-20" data-testid="page-not-found">
        <p className="font-display text-7xl text-[#D4AF37]">404</p>
        <p>This page does not exist or is not published.</p>
        <Link to="/" className="me-btn">Back to Home</Link>
      </div>
    );
  }
  return (
    <div data-testid={`page-${slug}`}>
      <PageRenderer page={page} settings={site.settings} />
      {slug === "home" && <HomeAiBotSection />}
    </div>
  );
}
