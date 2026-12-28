import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Menu, X, MessageCircle, Download } from "lucide-react";
import { useSite, themeVars } from "../../lib/site";
import { useAuth } from "../../lib/auth";
import { fileUrl, waLink } from "../../lib/api";
import LogoLoader from "../LogoLoader";
import FestivalLogo from "../FestivalLogo";
import MathBot3DWidget from "../MathBot3DWidget";
import "./PublicSiteClassic.css";

function useScrollToApp(onDone) {
  const nav = useNavigate();
  const loc = useLocation();
  return () => {
    if (onDone) onDone();
    const scroll = () => {
      const el = document.getElementById("download-app");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return true;
      }
      return false;
    };
    if (loc.pathname === "/") {
      scroll();
      return;
    }
    nav("/");
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (scroll() || tries >= 25) clearInterval(timer);
    }, 100);
  };
}

export function Logo({ settings, small }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 shrink-0" data-testid="site-logo">
      <FestivalLogo
        src={settings.logo_url ? fileUrl(settings.logo_url) : ""}
        alt={settings.site_name}
        className={small ? "h-8" : "h-10"}
      />
      <span className="leading-none whitespace-nowrap">
        <span className={`block font-display font-bold ${small ? "text-lg" : "text-[17px] xl:text-[18px]"} tracking-[0.14em]`} style={{ color: "#0f291e" }}>{settings.site_name}</span>
        <span className="block text-[9px] uppercase font-semibold tracking-[0.22em] mt-1" style={{ color: "#9a6e10" }}>{settings.tagline}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ settings, pages, preview }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth() || {};
  const navTo = useNavigate();
  const loc = useLocation();
  const goToCourses = () => {
    setOpen(false);
    const tryScroll = () => {
      const el = document.getElementById("courses") || document.querySelector("[data-testid*='section-collection']");
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); return true; }
      return false;
    };
    if (loc.pathname === "/") { tryScroll(); return; }
    navTo("/");
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      if (tryScroll() || tries >= 25) clearInterval(timer);
    }, 100);
  };
  const goToApp = useScrollToApp(() => setOpen(false));
  const h = settings.header || {};
  const nav = [...pages].filter((p) => p.show_in_nav).sort((a, b) => (a.nav_order || 0) - (b.nav_order || 0));
  const link = (p) => (p.slug === "home" ? "/" : `/${p.slug}`);
  const cls = ({ isActive }) => `text-[13px] whitespace-nowrap transition-colors hover:text-[color:var(--me-gold)] ${isActive ? "text-[color:var(--me-gold)]" : ""}`;
  return (
    <header className={`${h.sticky !== false && !preview ? "fixed" : "absolute"} top-0 inset-x-0 z-50 backdrop-blur-xl border-b border-[#D4AF37]/10`}
      style={{ background: h.bg, color: h.textColor }} data-testid="site-header">
      <div className="max-w-[1440px] mx-auto px-4 lg:px-6 h-20 flex items-center justify-between gap-4">
        <Logo settings={settings} />
        <nav className="hidden xl:flex items-center gap-3.5 2xl:gap-5 min-w-0">
          {nav.map((p) => <NavLink key={p.slug} to={link(p)} end className={cls} data-testid={`nav-${p.slug}`}>{p.title}</NavLink>)}
          <button
            type="button"
            onClick={goToCourses}
            className="text-[13px] whitespace-nowrap transition-colors text-[#1f2937] hover:text-[#115e3b] font-medium cursor-pointer"
            data-testid="nav-courses"
          >
            Courses
          </button>
          {h.showAdmission !== false && <NavLink to="/admission" className={cls} data-testid="nav-admission">Admission</NavLink>}
          <Link
            to="/app"
            className="text-[13px] whitespace-nowrap inline-flex items-center gap-1 font-semibold transition-colors text-[#0f766e] hover:opacity-80"
            data-testid="nav-download-app"
          >
            <Download size={13} /> App
          </Link>
        </nav>
        <div className="hidden xl:flex items-center gap-3 shrink-0">
          <Link to={user ? (user.role === "student" ? "/student" : "/dashboard") : "/login"} className="text-[13px] whitespace-nowrap font-medium hover:text-[color:var(--me-gold)] transition-colors" data-testid="nav-login">
            {user ? "My Panel" : "Login"}
          </Link>
          <Link to="/admission" className="me-btn !py-2 !px-4 text-[13px] whitespace-nowrap" data-testid="nav-apply-btn">Apply Now</Link>
        </div>
        <button className="xl:hidden shrink-0" onClick={() => setOpen(!open)} aria-label="Toggle menu" data-testid="mobile-menu-toggle">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <div className="xl:hidden px-6 pb-6 pt-2 flex flex-col gap-3.5 bg-white border-t border-slate-200 max-h-[calc(100vh-5rem)] overflow-y-auto" data-testid="mobile-menu">
          {nav.map((p) => <NavLink key={p.slug} to={link(p)} end className={cls} onClick={() => setOpen(false)}>{p.title}</NavLink>)}
          <NavLink to="/admission" className={cls} onClick={() => setOpen(false)}>Student Admission</NavLink>
          <button type="button" onClick={goToCourses} className="text-left text-sm font-medium text-[#1f2937]" data-testid="mobile-nav-courses">Courses</button>
          <Link to="/app" className="text-left text-sm font-semibold inline-flex items-center gap-1.5 text-[#0f766e]" onClick={() => setOpen(false)} data-testid="mobile-nav-download-app">
            <Download size={14} /> Official App Download
          </Link>
          <Link to={user ? (user.role === "student" ? "/student" : "/dashboard") : "/login"} className="me-btn justify-center mt-1" onClick={() => setOpen(false)}>
            {user ? "My Panel" : "Login"}
          </Link>
          <Link to="/admission" className="me-btn me-btn-ghost justify-center" onClick={() => setOpen(false)}>Apply for Admission</Link>
        </div>
      )}
    </header>
  );
}

export function SiteFooter({ settings, pages }) {
  const f = settings.footer || {}, c = settings.contact || {};
  const goToApp = useScrollToApp();
  return (
    <footer className="border-t border-[#D4AF37]/15" style={{ background: f.bg }} data-testid="site-footer">
      <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-16 grid md:grid-cols-3 gap-12">
        <div>
          <Logo settings={settings} small />
          <p className="mt-6 text-sm text-[color:var(--me-muted)] max-w-xs">{f.text}</p>
        </div>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {pages.filter((p) => p.show_in_nav).map((p) => <Link key={p.slug} to={p.slug === "home" ? "/" : `/${p.slug}`} className="hover:text-[color:var(--me-gold)]">{p.title}</Link>)}
          <Link to="/admission" className="hover:text-[color:var(--me-gold)]">Student Admission</Link>
          <Link to="/app" className="text-left hover:text-[#0f766e] font-medium">Official App Download</Link>
          <Link to="/login" className="hover:text-[color:var(--me-gold)]">Login</Link>
        </div>
        <div className="text-sm space-y-2 text-[color:var(--me-muted)]">
          <p>{c.phone}</p><p>{c.email}</p><p>{c.address}</p>
        </div>
      </div>
      <p className="text-center text-xs text-[color:var(--me-muted)] pb-8">© {new Date().getFullYear()} {f.copyright}</p>
    </footer>
  );
}

export default function PublicLayout() {
  const { site, error } = useSite();
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  if (error) return <div className="min-h-screen flex items-center justify-center" data-testid="site-error">Unable to load the website. Please refresh.</div>;
  if (!site) return <LogoLoader text="Preparing Math Empire…" />;
  const s = site.settings;
  return (
    <div style={{ ...themeVars(s.theme), background: "var(--me-navy)", color: "var(--me-text)", fontFamily: "var(--me-body-font)" }} className="me-public-site min-h-screen">
      <SiteHeader settings={s} pages={site.pages} />
      <main><Outlet /></main>
      <SiteFooter settings={s} pages={site.pages} />
      <a href={waLink(s.contact?.whatsapp || "919612160236", "Hello! I am interested in your services.")} target="_blank" rel="noreferrer"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform"
        aria-label="Chat on WhatsApp" data-testid="whatsapp-float-btn"><MessageCircle /></a>
      <MathBot3DWidget isPublic />
    </div>
  );
}
