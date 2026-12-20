import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Menu, X, MessageCircle } from "lucide-react";
import { useSite, themeVars } from "../../lib/site";
import { useAuth } from "../../lib/auth";
import { fileUrl, waLink } from "../../lib/api";
import "./PublicSiteClassic.css";

export function Logo({ settings, small }) {
  return (
    <Link to="/" className="flex items-center gap-3" data-testid="site-logo">
      {settings.logo_url ? (
        <img src={fileUrl(settings.logo_url)} alt={settings.site_name} className={small ? "h-9" : "h-11"} style={{ width: "auto" }} />
      ) : (
        <span className="w-10 h-10 border border-[#D4AF37]/60 flex items-center justify-center font-display text-2xl" style={{ color: "var(--me-gold)" }}>Σ</span>
      )}
      <span className="leading-none whitespace-nowrap">
        <span className="block font-display text-xl tracking-[0.18em] text-[color:var(--me-ivory)]">{settings.site_name}</span>
        <span className="block text-[10px] uppercase tracking-[0.3em] mt-1" style={{ color: "var(--me-gold)" }}>{settings.tagline}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ settings, pages, preview }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth() || {};
  const h = settings.header || {};
  const nav = [...pages].filter((p) => p.show_in_nav).sort((a, b) => (a.nav_order || 0) - (b.nav_order || 0));
  const link = (p) => (p.slug === "home" ? "/" : `/${p.slug}`);
  const cls = ({ isActive }) => `text-sm whitespace-nowrap transition-colors hover:text-[color:var(--me-gold)] ${isActive ? "text-[color:var(--me-gold)]" : ""}`;
  return (
    <header className={`${h.sticky !== false && !preview ? "fixed" : "absolute"} top-0 inset-x-0 z-50 backdrop-blur-xl border-b border-[#D4AF37]/10`}
      style={{ background: h.bg, color: h.textColor }} data-testid="site-header">
      <div className="max-w-[1320px] mx-auto px-6 h-20 flex items-center justify-between gap-6">
        <Logo settings={settings} />
        <nav className="hidden min-[1360px]:flex items-center gap-5">
          {nav.map((p) => <NavLink key={p.slug} to={link(p)} end className={cls} data-testid={`nav-${p.slug}`}>{p.title}</NavLink>)}
          {h.showAdmission !== false && <NavLink to="/admission" className={cls} data-testid="nav-admission">Student Admission</NavLink>}
          <Link to="/#download-app" className="text-sm whitespace-nowrap transition-colors hover:text-[color:var(--me-gold)]" data-testid="nav-download-app">Download Our App</Link>
          <Link to={user ? (user.role === "student" ? "/student" : "/dashboard") : "/login"} className="text-sm hover:text-[color:var(--me-gold)] transition-colors" data-testid="nav-login">
            {user ? "My Panel" : "Login"}
          </Link>
          <Link to="/admission" className="me-btn !py-2.5 !px-5 text-sm whitespace-nowrap" data-testid="nav-apply-btn">Apply for Admission</Link>
        </nav>
        <button className="min-[1360px]:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" data-testid="mobile-menu-toggle">{open ? <X /> : <Menu />}</button>
      </div>
      {open && (
        <div className="min-[1360px]:hidden px-6 pb-6 flex flex-col gap-4 bg-[color:var(--me-navy)]" data-testid="mobile-menu">
          {nav.map((p) => <NavLink key={p.slug} to={link(p)} end className={cls} onClick={() => setOpen(false)}>{p.title}</NavLink>)}
          <NavLink to="/admission" className={cls} onClick={() => setOpen(false)}>Student Admission</NavLink>
          <Link to="/#download-app" className={cls} onClick={() => setOpen(false)}>Download Our App</Link>
          <Link to="/login" className="me-btn justify-center" onClick={() => setOpen(false)}>Login</Link>
        </div>
      )}
    </header>
  );
}

export function SiteFooter({ settings, pages }) {
  const f = settings.footer || {}, c = settings.contact || {};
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
          <Link to="/#download-app" className="hover:text-[color:var(--me-gold)]">Download Our App</Link>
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
  if (!site) return <div className="min-h-screen flex items-center justify-center font-display text-3xl text-[#D4AF37] animate-pulse" data-testid="site-loading">Σ</div>;
  const s = site.settings;
  return (
    <div style={{ ...themeVars(s.theme), background: "var(--me-navy)", color: "var(--me-text)", fontFamily: "var(--me-body-font)" }} className="me-public-site min-h-screen">
      <SiteHeader settings={s} pages={site.pages} />
      <main><Outlet /></main>
      <SiteFooter settings={s} pages={site.pages} />
      <a href={waLink(s.contact?.whatsapp || "919612160236", "Hello! I am interested in your services.")} target="_blank" rel="noreferrer"
        className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-[#25D366] text-white flex items-center justify-center shadow-xl hover:scale-105 transition-transform"
        aria-label="Chat on WhatsApp" data-testid="whatsapp-float-btn"><MessageCircle /></a>
    </div>
  );
}
