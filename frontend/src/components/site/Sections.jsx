import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Phone, Mail, MapPin, Clock, MessageCircle, Play, Download, ShoppingBag, Trophy, Award, Quote, X, GraduationCap, ArrowRight, UserRound, Smartphone, PlayCircle, ShieldCheck } from "lucide-react";
import { api, fileUrl, ytId, ytThumb, waLink } from "../../lib/api";

const shadowMap = { none: "none", sm: "0 6px 18px -10px rgba(0,0,0,.6)", lg: "0 30px 60px -30px rgba(0,0,0,.9)" };
const WA_TEXT = "Hello! I am interested in your services.";

function bgOf(st) {
  if (st.bgImage) {
    const o = st.overlay ?? 0.6;
    return `linear-gradient(rgba(11,19,43,${o}),rgba(11,19,43,${o})), url("${fileUrl(st.bgImage)}") center/cover no-repeat`;
  }
  if (st.gradientFrom && st.gradientTo) return `linear-gradient(${st.gradientDir || "135deg"}, ${st.gradientFrom}, ${st.gradientTo})`;
  return st.bgColor || undefined;
}

export function SectionShell({ section, children, className = "" }) {
  const st = section.style || {};
  const style = {
    background: bgOf(st),
    color: st.textColor || undefined,
    paddingTop: st.paddingY != null && st.paddingY !== "" ? `${st.paddingY}px` : undefined,
    paddingBottom: st.paddingY != null && st.paddingY !== "" ? `${st.paddingY}px` : undefined,
    minHeight: st.minHeight ? `${st.minHeight}px` : undefined,
    textAlign: st.align || undefined,
    "--me-gold": st.accentColor || undefined,
  };
  return (
    <section id={section.props?.anchor || undefined} data-testid={`section-${section.type}-${section.id}`}
      className={`relative overflow-hidden py-20 md:py-28 ${className}`} style={style}>
      {st.bgVideo && (
        <video className="absolute inset-0 w-full h-full object-cover opacity-30" src={fileUrl(st.bgVideo)} autoPlay muted loop playsInline />
      )}
      <div className="relative mx-auto px-6 md:px-10" style={{ maxWidth: st.maxWidth ? `${st.maxWidth}px` : "1200px" }}>{children}</div>
    </section>
  );
}

export function Heading({ p, st, center }) {
  if (!p.heading && !p.eyebrow) return null;
  return (
    <div className={`mb-12 ${center || st.align === "center" ? "text-center mx-auto" : ""} max-w-3xl`} style={st.align === "center" ? { marginInline: "auto" } : {}}>
      {p.eyebrow && <p className="uppercase tracking-[0.28em] text-xs mb-4" style={{ color: "var(--me-gold)" }}>{p.eyebrow}</p>}
      {p.heading && (
        <h2 className="font-display leading-[1.05] text-4xl sm:text-5xl"
          style={{ color: st.headingColor || "var(--me-ivory)", fontSize: st.headingSize ? `${st.headingSize}px` : undefined }}>{p.heading}</h2>
      )}
    </div>
  );
}

export function Btn({ to, children, st = {}, ghost, testid }) {
  const nav = useNavigate();
  const style = ghost ? { borderColor: st.buttonBg, color: st.buttonBg } : { background: st.buttonBg, color: st.buttonText };
  if (st.buttonRadius != null && st.buttonRadius !== "") style.borderRadius = `${st.buttonRadius}px`;
  if (st.buttonHover) style["--me-btn-hover"] = st.buttonHover;
  const cls = `me-btn ${ghost ? "me-btn-ghost" : ""}`;
  if (!to) return null;
  if (/^https?:|^mailto:|^tel:/.test(to)) return <a href={to} target="_blank" rel="noreferrer" className={cls} style={style} data-testid={testid}>{children}</a>;
  if (to.startsWith("/#") || to.startsWith("#")) {
    const anchor = to.replace(/^\/?#/, "");
    return (
      <button
        type="button"
        className={cls}
        style={style}
        data-testid={testid}
        onClick={() => {
          nav("/");
          setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth" }), 80);
        }}
      >
        {children}
      </button>
    );
  }
  return <Link to={to} className={cls} style={style} data-testid={testid}>{children}</Link>;
}

const cardStyle = (st) => ({
  background: st.cardBg || undefined, borderColor: st.cardBorder || undefined,
  borderRadius: st.cardRadius != null && st.cardRadius !== "" ? `${st.cardRadius}px` : undefined, boxShadow: shadowMap[st.shadow] || undefined,
});
const paragraphs = (t = "") => t.split(/\n\s*\n/).filter(Boolean);
const gridCols = (n) => ({ 1: "lg:grid-cols-1", 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" }[n] || "lg:grid-cols-3");

function FounderFrame({ src, caption, width, overlay }) {
  return (
    <div className="relative mx-auto" style={{ maxWidth: width ? `${width}px` : "440px" }}>
      <div className="absolute -inset-3 border border-[#D4AF37]/40 translate-x-4 translate-y-4" style={{ borderRadius: "calc(var(--me-card-radius) + 4px)" }} />
      <div className="relative aspect-[4/5] overflow-hidden bg-[color:var(--me-charcoal)] shadow-2xl" style={{ borderRadius: "var(--me-card-radius)" }}>
        {src ? (
          <img src={fileUrl(src)} alt={caption || "Dr. Subrata Saha"} className="w-full h-full object-cover object-top" data-testid="founder-photo" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center me-math-bg text-center p-8" data-testid="founder-photo-placeholder">
            <span className="font-display text-8xl" style={{ color: "var(--me-gold)" }}>Σ</span>
            <p className="font-display text-2xl mt-4 text-[color:var(--me-ivory)]">Dr. Subrata Saha</p>
            <p className="text-xs mt-2 text-[color:var(--me-muted)]">Photo can be uploaded in Website Designer</p>
          </div>
        )}
        {overlay && caption && (
          <p className="absolute bottom-3 inset-x-3 px-4 py-3 text-sm text-white bg-[#0A0E0D]/75 backdrop-blur-md" style={{ borderRadius: "calc(var(--me-card-radius) - 4px)" }} data-testid="founder-caption">{caption}</p>
        )}
      </div>
      {caption && !overlay && <p className="mt-6 text-sm tracking-widest uppercase text-[color:var(--me-muted)]">{caption}</p>}
    </div>
  );
}

function Hero({ section, settings }) {
  const p = section.props, st = section.style || {};
  const img = p.image || settings.founder_photo;
  const layout = p.layout || "image-right";
  const text = (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
      {p.eyebrow && <p className="uppercase tracking-[0.35em] text-[11px] mb-6" style={{ color: "var(--me-gold)" }}>{p.eyebrow}</p>}
      <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.08]" data-testid="hero-heading"
        style={{ color: st.headingColor || "var(--me-ivory)", fontSize: st.headingSize ? `${st.headingSize}px` : undefined }}>{p.heading}</h1>
      <span className={`block h-px w-20 mt-8 ${layout === "center" ? "mx-auto" : ""}`} style={{ background: "var(--me-gold)" }} />
      {p.subheading && <p className="mt-8 text-base md:text-lg max-w-xl leading-relaxed" style={{ color: st.textColor || "var(--me-muted)", fontSize: st.bodySize ? `${st.bodySize}px` : undefined }}>{p.subheading}</p>}
      <div className={`mt-10 flex flex-wrap gap-4 ${layout === "center" ? "justify-center" : ""}`}>
        <Btn to={p.primaryLink} st={st} testid="hero-primary-btn">{p.primaryText} <ArrowRight size={16} /></Btn>
        <Btn to={p.secondaryLink} st={st} ghost testid="hero-secondary-btn">{p.secondaryText}</Btn>
      </div>
    </motion.div>
  );
  return (
    <SectionShell section={section} className="me-noise min-h-[86vh] flex items-center !pt-32">
      <div className="absolute inset-0 me-hero-glow pointer-events-none" />
      <div className="absolute inset-0 me-math-bg pointer-events-none" />
      {["∫", "π", "∑", "√", "∞", "θ"].map((s, i) => (
        <span key={s} aria-hidden className="absolute font-display me-float select-none pointer-events-none"
          style={{ color: "var(--me-gold)", opacity: 0.08, fontSize: `${60 + i * 18}px`, top: `${10 + i * 13}%`, left: `${(i * 17 + 5) % 90}%`, animationDelay: `${i * 1.2}s` }}>{s}</span>
      ))}
      {layout === "center" ? (
        <div className="relative text-center max-w-4xl mx-auto">{text}</div>
      ) : (
        <div className={`relative grid lg:grid-cols-[1.15fr_0.85fr] gap-16 items-center ${layout === "image-left" ? "lg:[&>*:first-child]:order-2" : ""}`}>
          {text}
          <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 1, delay: 0.2 }}>
            <FounderFrame src={img} caption={p.imageCaption} width={st.imageWidth} overlay />
          </motion.div>
        </div>
      )}
    </SectionShell>
  );
}

function Stats({ section }) {
  const [s, setS] = useState(null);
  useEffect(() => {
    api.get("/public/stats").then((r) => setS(r.data)).catch(() => setS({}));
  }, []);
  const st = section.style || {};
  const items = [["25+", "Years of teaching experience"], [s?.students ?? "—", "Enrolled students"], [s?.courses ?? "—", "Courses offered"],
    [s?.achievers ?? "—", "Listed achievers"], [s?.videos ?? "—", "Classroom videos"]];
  return (
    <SectionShell section={section} className="!py-16 border-y border-[#D4AF37]/15">
      {section.props.heading && <p className="uppercase tracking-[0.28em] text-xs mb-8" style={{ color: "var(--me-gold)" }}>{section.props.heading}</p>}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-8">
        {items.map(([v, l], i) => (
          <div key={l} data-testid={`stat-${i}`} className="border-l border-[#D4AF37]/30 pl-5">
            <p className="font-display text-5xl" style={{ color: st.headingColor || "var(--me-ivory)" }}>{v}</p>
            <p className="text-sm mt-2 text-[color:var(--me-muted)]">{l}</p>
          </div>
        ))}
      </div>
    </SectionShell>
  );
}

function TextSec({ section }) {
  const p = section.props, st = section.style || {};
  return (
    <SectionShell section={section}>
      <div className={`grid gap-12 ${st.columns === 1 ? "" : "lg:grid-cols-[0.8fr_1.2fr]"}`}>
        <Heading p={p} st={st} />
        <div className="space-y-6 text-base md:text-lg leading-relaxed" style={{ color: st.textColor || "var(--me-text)", fontSize: st.bodySize ? `${st.bodySize}px` : undefined }}>
          {paragraphs(p.body).map((t, i) => <p key={i}>{t}</p>)}
          {p.buttonText && <Btn to={p.buttonLink} st={st}>{p.buttonText}</Btn>}
        </div>
      </div>
    </SectionShell>
  );
}

function PageHeader({ section }) {
  const p = section.props, st = section.style || {};
  return (
    <SectionShell section={section} className="!pt-40 !pb-16 me-noise">
      <div className="absolute inset-0 me-math-bg pointer-events-none" />
      <p className="uppercase tracking-[0.3em] text-xs mb-5 relative" style={{ color: "var(--me-gold)" }}>{p.eyebrow}</p>
      <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl relative" style={{ color: st.headingColor || "var(--me-ivory)", fontSize: st.headingSize ? `${st.headingSize}px` : undefined }}>{p.heading}</h1>
      {p.body && <p className="mt-6 max-w-2xl text-base md:text-lg text-[color:var(--me-muted)] relative">{p.body}</p>}
    </SectionShell>
  );
}

function ListSec({ section }) {
  const p = section.props, st = section.style || {};
  const items = (p.items || "").split("\n").map((s) => s.trim()).filter(Boolean);
  return (
    <SectionShell section={section}>
      <Heading p={p} st={st} />
      {p.intro && <p className="-mt-6 mb-10 max-w-2xl text-[color:var(--me-muted)]">{p.intro}</p>}
      <div className={`grid sm:grid-cols-2 ${gridCols(st.columns || 3)} gap-4`}>
        {items.map((t, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}
            className="me-card p-5 flex gap-4 items-start" style={cardStyle(st)}>
            <span className="font-mono-me text-xs mt-1" style={{ color: "var(--me-gold)" }}>{String(i + 1).padStart(2, "0")}</span>
            <span className="leading-relaxed">{t}</span>
          </motion.div>
        ))}
      </div>
    </SectionShell>
  );
}

function ImageText({ section, settings }) {
  const p = section.props, st = section.style || {};
  const img = p.image || settings.founder_photo;
  return (
    <SectionShell section={section} className="!pt-36">
      <div className={`grid lg:grid-cols-[0.8fr_1.2fr] gap-16 items-start ${p.imagePosition === "right" ? "lg:[&>*:first-child]:order-2" : ""}`}>
        <FounderFrame src={img} caption={p.imageCaption} width={st.imageWidth} />
        <div>
          {p.eyebrow && <p className="uppercase tracking-[0.22em] text-xs mb-5" style={{ color: "var(--me-gold)" }}>{p.eyebrow}</p>}
          <h2 className="font-display text-4xl sm:text-5xl lg:text-6xl mb-8" style={{ color: st.headingColor || "var(--me-ivory)", fontSize: st.headingSize ? `${st.headingSize}px` : undefined }}>{p.heading}</h2>
          <div className="space-y-5 leading-relaxed text-base md:text-lg" style={{ color: st.textColor || "var(--me-text)" }}>
            {paragraphs(p.body).map((t, i) => <p key={i}>{t}</p>)}
          </div>
          {p.buttonText && <div className="mt-8"><Btn to={p.buttonLink} st={st}>{p.buttonText}</Btn></div>}
        </div>
      </div>
    </SectionShell>
  );
}

function QuoteSec({ section }) {
  const p = section.props, st = section.style || {};
  return (
    <SectionShell section={section} className="text-center">
      <Quote className="mx-auto mb-8" size={36} style={{ color: "var(--me-gold)" }} />
      <blockquote className="font-display text-3xl md:text-5xl leading-tight max-w-4xl mx-auto italic" style={{ color: st.headingColor || "var(--me-ivory)" }}>“{p.text}”</blockquote>
      {p.author && <p className="mt-8 uppercase tracking-[0.25em] text-xs" style={{ color: "var(--me-gold)" }}>{p.author}</p>}
    </SectionShell>
  );
}

function Cta({ section }) {
  const p = section.props, st = section.style || {};
  return (
    <SectionShell section={section}>
      <div className="me-card p-10 md:p-16 grid md:grid-cols-[1.4fr_1fr] gap-10 items-center" style={cardStyle(st)}>
        <div>
          <h2 className="font-display text-4xl md:text-5xl" style={{ color: st.headingColor || "var(--me-ivory)" }}>{p.heading}</h2>
          {p.body && <p className="mt-5 text-[color:var(--me-muted)]">{p.body}</p>}
        </div>
        <div className="flex flex-wrap gap-4 md:justify-end">
          <Btn to={p.buttonLink} st={st} testid="cta-primary-btn">{p.buttonText}</Btn>
          <Btn to={p.secondaryLink} st={st} ghost>{p.secondaryText}</Btn>
        </div>
      </div>
    </SectionShell>
  );
}

function Media({ section }) {
  const p = section.props, st = section.style || {};
  const id = ytId(p.videoUrl || "");
  return (
    <SectionShell section={section}>
      <Heading p={p} st={st} />
      {id ? (
        <div className="aspect-video w-full overflow-hidden me-card" style={cardStyle(st)}>
          <iframe className="w-full h-full" src={`https://www.youtube.com/embed/${id}`} title={p.heading || "Video"} allowFullScreen />
        </div>
      ) : p.image ? (
        <img src={fileUrl(p.image)} alt={p.heading || ""} className="mx-auto" style={{ width: st.imageWidth ? `${st.imageWidth}px` : "100%", borderRadius: "var(--me-card-radius)" }} />
      ) : null}
      {p.body && <p className="mt-6 text-[color:var(--me-muted)]">{p.body}</p>}
      {p.buttonText && <div className="mt-8"><Btn to={p.buttonLink} st={st}>{p.buttonText}</Btn></div>}
    </SectionShell>
  );
}

function ContactSec({ section, settings }) {
  const p = { ...(settings.contact || {}), ...section.props }, st = section.style || {};
  const socials = (p.socials || "").split("\n").map((l) => l.split("|")).filter((a) => a[1]);
  const rows = [
    [Phone, "Phone / WhatsApp", p.phone, `tel:${(p.phone || "").replace(/\s/g, "")}`],
    [Mail, "Email", p.email, `mailto:${p.email}`],
    [MapPin, "Location", p.address],
    [Clock, "Working hours", p.hours],
  ];
  return (
    <SectionShell section={section} className="!pt-6">
      <div className="grid lg:grid-cols-2 gap-10">
        <div className="space-y-4">
          {rows.map(([Icon, label, val, href]) => val && (
            <div key={label} className="me-card p-6 flex gap-5" style={cardStyle(st)}>
              <Icon size={20} style={{ color: "var(--me-gold)" }} className="mt-1 shrink-0" />
              <div>
                <p className="text-xs uppercase tracking-widest text-[color:var(--me-muted)]">{label}</p>
                {href ? <a href={href} className="text-lg hover:underline" data-testid={`contact-${label.split(" ")[0].toLowerCase()}`}>{val}</a> : <p className="text-lg">{val}</p>}
              </div>
            </div>
          ))}
          {p.guidance && <p className="text-sm text-[color:var(--me-muted)] flex gap-2 items-center"><GraduationCap size={16} /> {p.guidance}</p>}
          <div className="flex flex-wrap gap-3 pt-2">
            <a className="me-btn" href={waLink(p.whatsapp || p.phone, WA_TEXT)} target="_blank" rel="noreferrer" data-testid="contact-whatsapp-btn"><MessageCircle size={16} /> Chat on WhatsApp</a>
            {socials.map(([n, u]) => <a key={n} href={u.trim()} target="_blank" rel="noreferrer" className="me-btn me-btn-ghost">{n.trim()}</a>)}
          </div>
        </div>
        {p.mapQuery && (
          <iframe title="Math Empire location" data-testid="contact-map" className="w-full min-h-[420px] h-full border border-[#D4AF37]/20"
            style={{ borderRadius: "var(--me-card-radius)", filter: "grayscale(0.4) contrast(1.05)" }} loading="lazy"
            src={`https://www.google.com/maps?q=${encodeURIComponent(p.mapQuery)}&output=embed`} />
        )}
      </div>
    </SectionShell>
  );
}

function VideoModal({ url, onClose }) {
  if (!url) return null;
  const id = ytId(url);
  return (
    <div className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose} data-testid="video-modal">
      <button className="absolute top-6 right-6 text-white" onClick={onClose} aria-label="Close video" data-testid="video-modal-close"><X /></button>
      <div className="w-full max-w-5xl aspect-video" onClick={(e) => e.stopPropagation()}>
        {id ? <iframe className="w-full h-full" src={`https://www.youtube.com/embed/${id}?autoplay=1`} title="Video" allow="autoplay" allowFullScreen />
          : <video className="w-full h-full" src={fileUrl(url)} controls autoPlay />}
      </div>
    </div>
  );
}

function ItemCard({ source, it, st, onPlay, onImg }) {
  const cs = cardStyle(st);
  if (source === "toppers") return (
    <div className="me-card overflow-hidden flex flex-col h-full" style={cs} data-testid={`topper-card-${it.id}`}>
      <div className="aspect-[4/4] bg-[color:var(--me-navy)] overflow-hidden relative border-b border-[#D4AF37]/15">
        {it.photo ? (
          <img src={fileUrl(it.photo)} alt={it.name} className="w-full h-full object-cover object-top" loading="lazy" />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center me-math-bg text-center p-6">
            <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#D4AF37]/50 flex items-center justify-center mb-3 bg-[#141B18]/70">
              <UserRound size={36} style={{ color: "var(--me-gold)" }} />
            </div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#D4AF37]">Photo Placeholder</p>
            <p className="text-[11px] text-[color:var(--me-muted)] mt-1">Upload from Admin Dashboard</p>
          </div>
        )}
        <span className="absolute top-3 left-3 px-2.5 py-1 text-[10px] uppercase tracking-widest font-semibold rounded-sm bg-[#0A0E0D]/80 text-[#D4AF37] border border-[#D4AF37]/30">
          Topper
        </span>
      </div>
      <div className="p-5 flex-1 flex flex-col">
        <p className="font-display text-2xl text-[color:var(--me-ivory)] tracking-wide">{it.name}</p>
        {(it.class_level || it.exam) && (
          <p className="text-sm text-[color:var(--me-muted)] mt-1">
            {[it.class_level, it.exam].filter(Boolean).join(" · ")}
          </p>
        )}
        {it.rank_marks && (
          <p className="mt-3 text-sm font-semibold" style={{ color: "var(--me-gold)" }}>{it.rank_marks}</p>
        )}
        {it.achievement && (
          <p className="text-xs mt-2 text-[color:var(--me-muted)] leading-relaxed">{it.achievement}</p>
        )}
      </div>
    </div>
  );
  if (source === "achievers") return (
    <div className="me-card overflow-hidden" style={cs}>
      <div className="aspect-[4/4] bg-[color:var(--me-navy)] overflow-hidden">
        {it.photo ? <img src={fileUrl(it.photo)} alt={it.name} className="w-full h-full object-cover" loading="lazy" /> : <div className="w-full h-full flex items-center justify-center"><Trophy size={48} style={{ color: "var(--me-gold)" }} /></div>}
      </div>
      <div className="p-5">
        <p className="font-display text-2xl text-[color:var(--me-ivory)]">{it.name}</p>
        <p className="text-sm text-[color:var(--me-muted)] mt-1">{it.exam} {it.year && `· ${it.year}`}</p>
        <div className="flex gap-4 mt-4 text-sm">
          {it.marks && <span><span className="text-[color:var(--me-muted)]">Marks </span><b style={{ color: "var(--me-gold)" }}>{it.marks}</b></span>}
          {it.rank && <span><span className="text-[color:var(--me-muted)]">Rank </span><b style={{ color: "var(--me-gold)" }}>{it.rank}</b></span>}
        </div>
        {(it.result || it.course) && <p className="text-xs mt-3 text-[color:var(--me-muted)]">{[it.result, it.course].filter(Boolean).join(" · ")}</p>}
      </div>
    </div>
  );
  if (source === "videos") return (
    <button className="me-card overflow-hidden text-left w-full group" style={cs} onClick={() => onPlay(it.youtube_url || it.video_file)} data-testid={`video-card-${it.id}`}>
      <div className="aspect-video relative bg-black">
        {(it.thumbnail || ytThumb(it.youtube_url)) && <img src={fileUrl(it.thumbnail) || ytThumb(it.youtube_url)} alt={it.title} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity" loading="lazy" />}
        <span className="absolute inset-0 flex items-center justify-center"><span className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "var(--me-gold)" }}><Play size={20} className="text-[#0B132B] ml-1" /></span></span>
      </div>
      <div className="p-5">
        {it.category && <p className="text-[10px] uppercase tracking-widest mb-2" style={{ color: "var(--me-gold)" }}>{it.category}</p>}
        <p className="font-display text-xl text-[color:var(--me-ivory)]">{it.title}</p>
        {it.description && <p className="text-sm text-[color:var(--me-muted)] mt-2 line-clamp-2">{it.description}</p>}
      </div>
    </button>
  );
  if (source === "gallery") return (
    <button className="me-card overflow-hidden w-full text-left group" style={cs} onClick={() => (it.type === "video" ? onPlay(it.video_url) : onImg(it))} data-testid={`gallery-item-${it.id}`}>
      <div className="aspect-[4/3] relative bg-black overflow-hidden">
        {(it.image || ytThumb(it.video_url)) && <img src={fileUrl(it.image) || ytThumb(it.video_url)} alt={it.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" loading="lazy" />}
        {it.type === "video" && <Play className="absolute bottom-4 right-4 text-white" />}
      </div>
      <div className="p-4"><p className="text-sm">{it.title}</p>{it.category && <p className="text-[10px] uppercase tracking-widest mt-1 text-[color:var(--me-muted)]">{it.category}</p>}</div>
    </button>
  );
  if (source === "books") return (
    <div className="me-card p-5 flex gap-5" style={cs}>
      <div className="w-28 shrink-0 aspect-[3/4] bg-[color:var(--me-navy)] overflow-hidden" style={{ borderRadius: 4 }}>
        {it.cover && <img src={fileUrl(it.cover)} alt={it.title} className="w-full h-full object-cover" loading="lazy" />}
      </div>
      <div className="flex-1">
        <p className="font-display text-2xl text-[color:var(--me-ivory)]">{it.title}</p>
        <p className="text-sm text-[color:var(--me-muted)]">{it.author}</p>
        {it.description && <p className="text-sm mt-3 line-clamp-3">{it.description}</p>}
        <p className="text-sm mt-3"><b style={{ color: "var(--me-gold)" }}>{it.price}</b> {it.availability && <span className="text-[color:var(--me-muted)]">· {it.availability}</span>}</p>
        <div className="flex flex-wrap gap-2 mt-4">
          {it.download_url && <a className="me-btn !py-2 !px-4 text-sm" href={fileUrl(it.download_url)} target="_blank" rel="noreferrer"><Download size={14} /> Download</a>}
          <a className="me-btn me-btn-ghost !py-2 !px-4 text-sm" href={it.purchase_link || waLink("919612160236", `Hello! I am interested in the book "${it.title}".`)} target="_blank" rel="noreferrer"><ShoppingBag size={14} /> Buy / Enquire</a>
        </div>
      </div>
    </div>
  );
  if (source === "testimonials") return (
    <div className="me-card p-8" style={cs}>
      <Quote size={22} style={{ color: "var(--me-gold)" }} />
      <p className="mt-5 leading-relaxed">{it.quote}</p>
      <p className="mt-6 font-display text-xl text-[color:var(--me-ivory)]">{it.name}</p>
      <p className="text-xs text-[color:var(--me-muted)]">{it.role}</p>
    </div>
  );
  if (source === "achievements") {
    const coverImg = it.thumbnail || it.image || it.student_photo;
    const videoSrc = it.video_url || it.video_file;
    return (
      <div className="me-card overflow-hidden flex flex-col h-full" style={cs} data-testid={`achievement-card-${it.id}`}>
        <div className="aspect-video bg-[color:var(--me-navy)] overflow-hidden relative">
          {coverImg ? (
            <img src={fileUrl(coverImg)} alt={it.title} className="w-full h-full object-cover" loading="lazy" />
          ) : ytThumb(it.video_url) ? (
            <img src={ytThumb(it.video_url)} alt={it.title} className="w-full h-full object-cover" loading="lazy" />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center me-math-bg">
              <Award size={40} style={{ color: "var(--me-gold)" }} />
              <p className="text-[11px] uppercase tracking-widest text-[color:var(--me-muted)] mt-2">Achievement</p>
            </div>
          )}
          {videoSrc && (
            <button
              type="button"
              onClick={() => onPlay(videoSrc)}
              className="absolute inset-0 flex items-center justify-center bg-black/25 hover:bg-black/40 transition-colors"
              aria-label={`Play video for ${it.title}`}
            >
              <span className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: "var(--me-gold)" }}>
                <Play size={18} className="text-[#0B132B] ml-0.5" />
              </span>
            </button>
          )}
        </div>
        <div className="p-6 flex-1 flex flex-col">
          <p className="text-[10px] uppercase tracking-widest flex items-center gap-2" style={{ color: "var(--me-gold)" }}>
            <Award size={12} /> {[it.category, it.year].filter(Boolean).join(" · ") || "Achiever & Achievement"}
          </p>
          <p className="font-display text-2xl mt-2 text-[color:var(--me-ivory)]">{it.title}</p>
          {(it.student_name || it.class_level || it.exam) && (
            <div className="flex items-center gap-3 mt-3">
              {it.student_photo && (
                <img src={fileUrl(it.student_photo)} alt={it.student_name || ""} className="w-10 h-10 rounded-full object-cover border border-[#D4AF37]/40" />
              )}
              <div className="text-xs">
                {it.student_name && <p className="font-semibold text-[color:var(--me-ivory)]">{it.student_name}</p>}
                {(it.class_level || it.exam) && <p className="text-[color:var(--me-muted)]">{[it.class_level, it.exam].filter(Boolean).join(" · ")}</p>}
              </div>
            </div>
          )}
          {it.rank_score && <p className="text-sm font-semibold mt-3" style={{ color: "var(--me-gold)" }}>{it.rank_score}</p>}
          {it.description && <p className="text-sm mt-2 text-[color:var(--me-muted)] flex-1">{it.description}</p>}
          {(it.certificate || videoSrc) && (
            <div className="flex flex-wrap gap-2 mt-4">
              {videoSrc && (
                <button type="button" onClick={() => onPlay(videoSrc)} className="me-btn !py-1.5 !px-3.5 text-xs">
                  <Play size={12} /> Watch Video
                </button>
              )}
              {it.certificate && (
                <a href={fileUrl(it.certificate)} target="_blank" rel="noreferrer" className="me-btn me-btn-ghost !py-1.5 !px-3.5 text-xs">
                  <Download size={12} /> Certificate
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
  const courseCover = it.image || it.thumbnail;
  return (
    <div className="me-card overflow-hidden flex flex-col h-full" style={cs} data-testid={`course-card-${it.id}`}>
      {courseCover ? (
        <img src={fileUrl(courseCover)} alt={it.title} className="w-full aspect-video object-cover" loading="lazy" />
      ) : (
        <div className="w-full aspect-video me-math-bg bg-gradient-to-br from-[#141B18] to-[#0A0E0D] flex flex-col items-center justify-center border-b border-[#D4AF37]/15">
          <GraduationCap size={36} style={{ color: "var(--me-gold)" }} />
          <p className="text-[11px] uppercase tracking-[0.25em] mt-2" style={{ color: "var(--me-gold)" }}>
            {it.category || "Mathematics"}
          </p>
        </div>
      )}
      <div className="p-6 flex flex-col flex-1">
        <p className="text-[10px] uppercase tracking-widest" style={{ color: "var(--me-gold)" }}>
          {[it.category, it.class_level].filter(Boolean).join(" · ") || "Programme"}
        </p>
        <p className="font-display text-3xl mt-2 text-[color:var(--me-ivory)]">{it.title}</p>
        {it.subjects && <p className="text-xs text-[#D4AF37]/90 mt-1">{it.subjects}</p>}
        {it.description && <p className="text-sm mt-3 text-[color:var(--me-muted)] flex-1 line-clamp-3">{it.description}</p>}
        <div className="flex items-center justify-between mt-5 text-sm">
          <span className="text-[color:var(--me-muted)]">{it.duration}</span>{it.fee && <b style={{ color: "var(--me-gold)" }}>{it.fee}</b>}
        </div>
        <div className="grid grid-cols-2 gap-2 mt-5">
          <Link to={`/course/${it.id}`} className="me-btn me-btn-ghost !py-2 !px-3 justify-center text-xs" data-testid={`course-details-${it.id}`}>Details</Link>
          <Link to={`/admission?course=${it.id}`} className="me-btn !py-2 !px-3 justify-center text-xs" data-testid={`course-apply-${it.id}`}>Apply</Link>
        </div>
      </div>
    </div>
  );
}

const EMPTY = { courses: "Courses will appear here soon.", toppers: "Toppers will be published soon.", achievers: "Achievers will be published soon.", achievements: "Our achievers and achievements will be published soon.",
  videos: "Classroom videos will be added soon.", gallery: "Gallery photos will be added soon.", books: "Books will be listed soon.", testimonials: "Student testimonials will appear here soon." };

function Collection({ section }) {
  const p = section.props, st = section.style || {};
  const [items, setItems] = useState(null);
  const [cat, setCat] = useState("");
  const [play, setPlay] = useState("");
  const [img, setImg] = useState(null);
  useEffect(() => {
    api.get(`/content/${p.source}`).then((r) => setItems(r.data)).catch(() => setItems([]));
  }, [p.source]);
  const cats = [...new Set((items || []).map((i) => i.category).filter(Boolean))];
  const list = (items || []).filter((i) => !cat || i.category === cat).slice(0, Number(p.limit) || 200);
  const cols = st.columns || (p.source === "books" ? 2 : p.source === "achievers" ? 4 : p.source === "toppers" ? 3 : 3);
  return (
    <SectionShell section={section}>
      <Heading p={p} st={st} />
      {p.showFilters && cats.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-10" data-testid={`filters-${p.source}`}>
          {["", ...cats].map((c) => (
            <button key={c || "all"} onClick={() => setCat(c)} className={`px-4 py-1.5 text-sm rounded-full border transition-colors ${cat === c ? "bg-[color:var(--me-gold)] text-[#0B132B] border-transparent" : "border-[#D4AF37]/30 hover:border-[color:var(--me-gold)]"}`}>{c || "All"}</button>
          ))}
        </div>
      )}
      {items === null ? (
        <div className={`grid sm:grid-cols-2 ${gridCols(cols)} gap-6`}>{[0, 1, 2].map((i) => <div key={i} className="me-card h-64 animate-pulse" />)}</div>
      ) : list.length === 0 ? (
        <p className="text-[color:var(--me-muted)] border border-dashed border-[#D4AF37]/25 p-10 text-center" data-testid={`empty-${p.source}`}>{EMPTY[p.source]}</p>
      ) : (
        <div className={`grid sm:grid-cols-2 ${gridCols(cols)} gap-6`}>
          {list.map((it, i) => (
            <motion.div key={it.id} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: Math.min(i, 8) * 0.05 }}>
              <ItemCard source={p.source} it={it} st={st} onPlay={setPlay} onImg={setImg} />
            </motion.div>
          ))}
        </div>
      )}
      <VideoModal url={play} onClose={() => setPlay("")} />
      {img && (
        <div className="fixed inset-0 z-[80] bg-black/90 flex items-center justify-center p-6" onClick={() => setImg(null)} data-testid="image-lightbox">
          <img src={fileUrl(img.image)} alt={img.title} className="max-h-[85vh] max-w-full" />
        </div>
      )}
    </SectionShell>
  );
}

export const RENDERERS = { hero: Hero, stats: Stats, text: TextSec, list: ListSec, image_text: ImageText, quote: QuoteSec, cta: Cta,
  media: Media, contact: ContactSec, collection: Collection, page_header: PageHeader };

function AppDownloadSection({ settings = {} }) {
  const app = settings.appDownload || {};
  const safeUrl = (value) => {
    if (!value || typeof value !== "string") return "";
    try {
      const parsed = new URL(value.trim());
      return ["https:", "http:"].includes(parsed.protocol) ? parsed.href : "";
    } catch {
      return "";
    }
  };
  const apkUrl = safeUrl(app.apkUrl);
  const playStoreUrl = safeUrl(app.playStoreUrl);
  return (
    <section id="download-app" className="me-app-download relative overflow-hidden">
      <div className="me-app-download-glow" aria-hidden="true" />
      <div className="relative max-w-[1200px] mx-auto px-6 md:px-10 py-20 md:py-24">
        <div className="grid lg:grid-cols-[1.2fr_0.8fr] gap-12 items-center">
          <div>
            <p className="uppercase tracking-[0.28em] text-xs mb-5 me-app-eyebrow">Learn anywhere, anytime</p>
            <h2 className="font-display text-4xl sm:text-5xl leading-tight me-app-title">Math Empire in your pocket.</h2>
            <p className="mt-6 max-w-2xl text-base md:text-lg leading-relaxed me-app-copy">
              Stay connected with your learning journey. Access your student experience from your mobile device when the official app is released.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {apkUrl ? (
                <a href={apkUrl} className="me-app-store-button" target="_blank" rel="noopener noreferrer" data-testid="app-apk-download"><Download size={19} /> Android APK <small>Download</small></a>
              ) : (
                <span className="me-app-store-button" aria-disabled="true" data-testid="app-apk-coming-soon"><Download size={19} /> Android APK <small>Coming soon</small></span>
              )}
              {playStoreUrl ? (
                <a href={playStoreUrl} className="me-app-store-button me-app-store-button-muted" target="_blank" rel="noopener noreferrer" data-testid="app-playstore-download"><PlayCircle size={20} /> Google Play <small>Get the app</small></a>
              ) : (
                <span className="me-app-store-button me-app-store-button-muted" aria-disabled="true" data-testid="app-playstore-coming-soon"><PlayCircle size={20} /> Google Play <small>Coming soon</small></span>
              )}
            </div>
            <p className="mt-5 text-xs me-app-note">Official app links are managed by the Math Empire Advanced Admin.</p>
          </div>
          <div className="me-app-preview mx-auto" aria-hidden="true">
            <div className="me-app-preview-top"><span /><span /><span /></div>
            <div className="me-app-preview-icon"><span>Σ</span></div>
            <p className="me-app-preview-name">MATH EMPIRE</p>
            <p className="me-app-preview-tag">A SCHOOL OF MATHEMATICS</p>
            <div className="me-app-preview-line" />
            <div className="me-app-preview-feature"><ShieldCheck size={17} /> Student-focused learning</div>
            <div className="me-app-preview-feature"><Smartphone size={17} /> Designed for mobile access</div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function PageRenderer({ page, settings }) {
  return (
    <>
      {(page.sections || []).filter((s) => s.visible !== false).map((s) => {
        const R = RENDERERS[s.type];
        return R ? <R key={s.id} section={s} settings={settings} /> : null;
      })}
      {page.slug === "home" && <AppDownloadSection settings={settings} />}
    </>
  );
}
