import { useEffect, useRef, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { Monitor, Tablet, Smartphone, Save, Rocket, History, Plus, Copy, Trash2, Eye, EyeOff, GripVertical, ChevronUp, ChevronDown, ExternalLink, Palette, FileText, Layers } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { Loading, Modal, DeleteButton, inp, btn, btnGhost } from "../../components/dash/ui";
import { Field, SECTION_TYPES, STYLE_GROUPS, THEME_FIELDS, defaultProps } from "./designerFields";

const uid = () => Math.random().toString(36).slice(2, 14);
const DEVICES = { desktop: ["100%", Monitor], tablet: ["820px", Tablet], mobile: ["390px", Smartphone] };

function Group({ title, children, open: initial = false }) {
  const [open, setOpen] = useState(initial);
  return (
    <div className="border-b border-[#2a3558]">
      <button className="w-full flex justify-between items-center py-3 text-sm text-[#FFFFF0]" onClick={() => setOpen(!open)}>{title}{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>
      {open && <div className="space-y-3 pb-4">{children}</div>}
    </div>
  );
}

function SectionPanel({ section, update }) {
  const schema = SECTION_TYPES[section.type];
  return (
    <div data-testid="section-props-panel">
      <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] mb-2">{schema.label}</p>
      <Group title="Content" open>
        {schema.fields.map((f) => <Field key={f.key} f={f} value={section.props[f.key]} onChange={(v) => update({ ...section, props: { ...section.props, [f.key]: v } })} />)}
      </Group>
      {STYLE_GROUPS.map(([g, fields]) => (
        <Group key={g} title={g}>
          {g === "Background" && (section.style.gradientFrom || section.style.gradientTo) && <div className="h-6 rounded-sm" style={{ background: `linear-gradient(${section.style.gradientDir || "135deg"}, ${section.style.gradientFrom || "#000"}, ${section.style.gradientTo || "#000"})` }} />}
          {fields.map((f) => <Field key={f.key} f={f} value={section.style[f.key]} onChange={(v) => update({ ...section, style: { ...section.style, [f.key]: v } })} />)}
          <button className="text-xs text-[#9AA3B8] hover:text-[#D4AF37]" onClick={() => { const st = { ...section.style }; fields.forEach((f) => delete st[f.key]); update({ ...section, style: st }); }}>Reset {g.toLowerCase()}</button>
        </Group>
      ))}
    </div>
  );
}

function GlobalPanel({ draft, setSettings, page, setPage, isAdvancedAdmin }) {
  const s = draft.settings;
  const [themes, setThemes] = useState([]);
  const [name, setName] = useState("");
  const loadThemes = () => api.get("/site/themes").then((r) => setThemes(r.data)).catch(() => {});
  useEffect(() => {
    loadThemes();
  }, []);
  const sub = (k, f, v) => setSettings({ ...s, [k]: { ...(s[k] || {}), [f]: v } });
  return (
    <div data-testid="global-props-panel">
      <Group title="Brand (logo, founder photo, name)" open>
        <Field f={{ key: "site_name", label: "Site name" }} value={s.site_name} onChange={(v) => setSettings({ ...s, site_name: v })} />
        <Field f={{ key: "tagline", label: "Tagline" }} value={s.tagline} onChange={(v) => setSettings({ ...s, tagline: v })} />
        <Field f={{ key: "logo_url", label: "Logo", type: "image" }} value={s.logo_url} onChange={(v) => setSettings({ ...s, logo_url: v })} />
        <Field f={{ key: "founder_photo", label: "Founder photo (Dr. Subrata Saha)", type: "image" }} value={s.founder_photo} onChange={(v) => setSettings({ ...s, founder_photo: v })} />
      </Group>
      <Group title="Global colours & typography">
        {THEME_FIELDS.map((f) => <Field key={f.key} f={f} value={s.theme[f.key]} onChange={(v) => sub("theme", f.key, v)} />)}
      </Group>
      <Group title="Theme presets">
        <div className="flex gap-2"><input className={inp} placeholder="Preset name" value={name} onChange={(e) => setName(e.target.value)} data-testid="preset-name" />
          <button className={btn} onClick={async () => { if (!name) return; await api.post("/site/themes", { name, theme: s.theme }); setName(""); loadThemes(); toast.success("Preset saved"); }} data-testid="preset-save">Save</button></div>
        {themes.map((t) => (
          <div key={t.id} className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2">{["navy", "charcoal", "gold", "ivory"].map((k) => <i key={k} className="w-3 h-3 inline-block rounded-full" style={{ background: t.theme[k] }} />)} {t.name}</span>
            <span className="flex gap-1"><button className={btnGhost} onClick={() => setSettings({ ...s, theme: { ...t.theme } })}>Apply</button>
              <DeleteButton label="" what={`preset ${t.name}`} onConfirm={async () => { await api.delete(`/site/themes/${t.id}`); loadThemes(); }} /></span>
          </div>
        ))}
      </Group>
      <Group title="Header & navigation">
        <Field f={{ key: "hbg", label: "Header background", type: "color" }} value={s.header?.bg} onChange={(v) => sub("header", "bg", v)} />
        <Field f={{ key: "htc", label: "Header text colour", type: "color" }} value={s.header?.textColor} onChange={(v) => sub("header", "textColor", v)} />
        <Field f={{ key: "hst", label: "Sticky header", type: "bool" }} value={s.header?.sticky !== false} onChange={(v) => sub("header", "sticky", v)} />
        <Field f={{ key: "had", label: "Show Admission link", type: "bool" }} value={s.header?.showAdmission !== false} onChange={(v) => sub("header", "showAdmission", v)} />
        <p className="text-xs text-[#9AA3B8]">Menu items come from pages marked “Show in menu” (order set in Pages tab).</p>
      </Group>
      <Group title="Footer">
        <Field f={{ key: "fbg", label: "Footer background", type: "color" }} value={s.footer?.bg} onChange={(v) => sub("footer", "bg", v)} />
        <Field f={{ key: "ftx", label: "Footer text", type: "textarea", rows: 2 }} value={s.footer?.text} onChange={(v) => sub("footer", "text", v)} />
        <Field f={{ key: "fcp", label: "Copyright" }} value={s.footer?.copyright} onChange={(v) => sub("footer", "copyright", v)} />
      </Group>
      <Group title="Contact details (used in footer & contact sections)">
        {["phone", "whatsapp", "email", "address", "hours", "mapQuery", "socials"].map((k) => <Field key={k} f={{ key: `c-${k}`, label: k, type: k === "socials" ? "textarea" : "text", rows: 3 }} value={s.contact?.[k]} onChange={(v) => sub("contact", k, v)} />)}
      </Group>
      {isAdvancedAdmin && <Group title="App Download Settings (Advanced Admin)">
        <p className="text-xs text-[#9AA3B8]">Set the official Android APK and Google Play Store URLs. Save the draft and publish the website to update the public download section. Leave a field empty to show “Coming soon”.</p>
        <Field f={{ key: "apkUrl", label: "Android APK download URL", placeholder: "https://example.com/math-empire.apk" }} value={s.appDownload?.apkUrl} onChange={(v) => sub("appDownload", "apkUrl", v.trim())} />
        <Field f={{ key: "playStoreUrl", label: "Google Play Store URL", placeholder: "https://play.google.com/store/apps/details?id=..." }} value={s.appDownload?.playStoreUrl} onChange={(v) => sub("appDownload", "playStoreUrl", v.trim())} />
      </Group>}
      <Group title="SEO — whole site">
        <Field f={{ key: "st", label: "Default title" }} value={s.seo?.title} onChange={(v) => sub("seo", "title", v)} />
        <Field f={{ key: "sd", label: "Default description", type: "textarea", rows: 3 }} value={s.seo?.description} onChange={(v) => sub("seo", "description", v)} />
        <Field f={{ key: "sk", label: "Keywords" }} value={s.seo?.keywords} onChange={(v) => sub("seo", "keywords", v)} />
      </Group>
      {page && <Group title={`SEO — ${page.title} page`}>
        <Field f={{ key: "pt", label: "Page title" }} value={page.seo?.title} onChange={(v) => setPage({ ...page, seo: { ...(page.seo || {}), title: v } })} />
        <Field f={{ key: "pd", label: "Page description", type: "textarea", rows: 3 }} value={page.seo?.description} onChange={(v) => setPage({ ...page, seo: { ...(page.seo || {}), description: v } })} />
      </Group>}
    </div>
  );
}

function PagesTab({ draft, setPages, slug, setSlug }) {
  const add = () => {
    const title = window.prompt("New page name");
    if (!title) return;
    const s = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    if (!s || draft.pages.some((p) => p.slug === s)) return toast.error("A page with this URL already exists");
    setPages([...draft.pages, { slug: s, title, published: false, show_in_nav: true, nav_order: draft.pages.length + 1, seo: { title: `${title} | Math Empire` },
      sections: [{ id: uid(), type: "page_header", visible: true, props: { eyebrow: "Math Empire", heading: title }, style: {} }] }]);
    setSlug(s);
  };
  const upd = (p, patch) => setPages(draft.pages.map((x) => (x.slug === p.slug ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-2" data-testid="pages-tab">
      {[...draft.pages].sort((a, b) => (a.nav_order || 0) - (b.nav_order || 0)).map((p) => (
        <div key={p.slug} className={`p-3 rounded-sm border ${slug === p.slug ? "border-[#D4AF37]" : "border-[#2a3558]"}`} data-testid={`page-item-${p.slug}`}>
          <div className="flex items-center gap-2">
            <button className="flex-1 text-left text-sm" onClick={() => setSlug(p.slug)}>{p.title} <span className="text-[10px] text-[#6b7491] font-mono-me">/{p.slug === "home" ? "" : p.slug}</span></button>
            <input type="number" className={`${inp} !w-14 !py-1`} value={p.nav_order || 0} onChange={(e) => upd(p, { nav_order: Number(e.target.value) })} aria-label="Menu order" />
          </div>
          {slug === p.slug && <div className="mt-2 space-y-2">
            <input className={inp} value={p.title} onChange={(e) => upd(p, { title: e.target.value })} aria-label="Rename page" data-testid="rename-page-input" />
            <div className="flex flex-wrap gap-3 text-xs">
              <label className="flex gap-1 items-center"><input type="checkbox" checked={p.published} disabled={p.slug === "home"} onChange={(e) => upd(p, { published: e.target.checked })} data-testid={`page-published-${p.slug}`} /> Published</label>
              <label className="flex gap-1 items-center"><input type="checkbox" checked={p.show_in_nav} onChange={(e) => upd(p, { show_in_nav: e.target.checked })} /> Show in menu</label>
            </div>
            {p.slug !== "home" && <DeleteButton what={`page ${p.title}`} onConfirm={async () => { setPages(draft.pages.filter((x) => x.slug !== p.slug)); setSlug("home"); }} testid={`delete-page-${p.slug}`} />}
          </div>}
        </div>
      ))}
      <button className={`${btnGhost} w-full justify-center`} onClick={add} data-testid="add-page-btn"><Plus size={14} /> New page</button>
    </div>
  );
}

function SectionsTab({ page, setPage, sel, setSel }) {
  const drag = useRef(null);
  const [addType, setAddType] = useState("text");
  const secs = page.sections;
  const set = (arr) => setPage({ ...page, sections: arr });
  const move = (from, to) => { if (to < 0 || to >= secs.length) return; const a = [...secs]; const [x] = a.splice(from, 1); a.splice(to, 0, x); set(a); };
  return (
    <div className="space-y-2" data-testid="sections-tab">
      {secs.map((s, i) => (
        <div key={s.id} draggable onDragStart={() => { drag.current = i; }} onDragOver={(e) => e.preventDefault()} onDrop={() => { move(drag.current, i); drag.current = null; }}
          className={`flex items-center gap-2 p-2 rounded-sm border text-sm cursor-pointer ${sel === s.id ? "border-[#D4AF37] bg-[#D4AF37]/10" : "border-[#2a3558] hover:border-[#D4AF37]/40"} ${s.visible === false ? "opacity-50" : ""}`}
          onClick={() => setSel(s.id)} data-testid={`section-item-${i}`}>
          <GripVertical size={14} className="text-[#6b7491] cursor-grab" />
          <span className="flex-1 truncate">{SECTION_TYPES[s.type]?.label}<span className="block text-[10px] text-[#9AA3B8] truncate">{s.props.heading || s.props.text || s.props.source}</span></span>
          <button onClick={(e) => { e.stopPropagation(); move(i, i - 1); }} aria-label="Move up"><ChevronUp size={14} /></button>
          <button onClick={(e) => { e.stopPropagation(); move(i, i + 1); }} aria-label="Move down"><ChevronDown size={14} /></button>
          <button onClick={(e) => { e.stopPropagation(); set(secs.map((x) => (x.id === s.id ? { ...x, visible: x.visible === false } : x))); }} aria-label="Toggle visibility" data-testid={`toggle-section-${i}`}>{s.visible === false ? <EyeOff size={14} /> : <Eye size={14} />}</button>
          <button onClick={(e) => { e.stopPropagation(); const a = [...secs]; a.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(s)), id: uid() }); set(a); }} aria-label="Duplicate" data-testid={`duplicate-section-${i}`}><Copy size={14} /></button>
          <button onClick={(e) => { e.stopPropagation(); if (window.confirm("Delete this section?")) { set(secs.filter((x) => x.id !== s.id)); setSel(null); } }} className="text-red-300" aria-label="Delete section" data-testid={`delete-section-${i}`}><Trash2 size={14} /></button>
        </div>
      ))}
      <div className="flex gap-2 pt-2">
        <select className={inp} value={addType} onChange={(e) => setAddType(e.target.value)} data-testid="add-section-type">{Object.entries(SECTION_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <button className={btn} onClick={() => { const n = { id: uid(), type: addType, visible: true, props: defaultProps(addType), style: {} }; set([...secs, n]); setSel(n.id); }} data-testid="add-section-btn"><Plus size={14} /></button>
      </div>
    </div>
  );
}

export default function Designer() {
  const { user } = useAuth();
  const isAdvancedAdmin = user?.role === "super_admin";
  const [draft, setDraft] = useState(null);
  const [meta, setMeta] = useState({});
  const [slug, setSlug] = useState("home");
  const [sel, setSel] = useState(null);
  const [tab, setTab] = useState("sections");
  const [device, setDevice] = useState("desktop");
  const [dirty, setDirty] = useState(false);
  const [versions, setVersions] = useState(null);
  const [busy, setBusy] = useState(false);
  const frame = useRef(null);
  const load = useCallback(async () => {
    try { const { data } = await api.get("/site/draft"); setDraft(data.draft); setMeta(data); setDirty(false); } catch (e) { toast.error(errMsg(e)); }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const push = useCallback((scrollTo) => {
    const targetOrigin = window.location.origin === "null" ? "*" : window.location.origin;
    if (draft && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ type: "me-preview", draft, slug, scrollTo }, targetOrigin);
  }, [draft, slug]);
  useEffect(() => {
    push();
  }, [push]);
  useEffect(() => {
    const onMsg = (e) => { if (e.data?.type === "me-preview-ready") push(); };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [push]);
  useEffect(() => {
    if (sel) push(sel);
  }, [sel]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!draft) return <Loading />;
  const page = draft.pages.find((p) => p.slug === slug) || draft.pages[0];
  const change = (d) => { setDraft(d); setDirty(true); };
  const setPage = (p) => change({ ...draft, pages: draft.pages.map((x) => (x.slug === page.slug ? p : x)) });
  const section = page.sections.find((s) => s.id === sel);
  const save = async () => {
    setBusy(true);
    try { await api.put("/site/draft", draft); setDirty(false); toast.success("Draft saved"); return true; } catch (e) { toast.error(errMsg(e)); return false; } finally { setBusy(false); }
  };
  const publish = async () => {
    const note = window.prompt("Publish note (optional)", "") ?? null;
    if (note === null) return;
    if (dirty && !(await save())) return;
    try { await api.post("/site/publish", { note }); toast.success("Published! The public website now shows these changes."); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const openVersions = async () => { setVersions([]); const { data } = await api.get("/site/versions"); setVersions(data); };

  return (
    <div className="-m-5 lg:-m-8 flex flex-col h-[calc(100vh-4rem)]" data-testid="website-designer">
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 border-b border-[#2a3558] bg-[#1C2541]">
        <p className="font-display text-2xl mr-3">Website Designer</p>
        <select className={`${inp} !w-44`} value={page.slug} onChange={(e) => { setSlug(e.target.value); setSel(null); }} data-testid="designer-page-select">{draft.pages.map((p) => <option key={p.slug} value={p.slug}>{p.title}</option>)}</select>
        <div className="flex border border-[#2a3558] rounded-sm">{Object.entries(DEVICES).map(([k, [, Icon]]) => (
          <button key={k} className={`px-3 py-2 ${device === k ? "bg-[#D4AF37] text-[#0B132B]" : ""}`} onClick={() => setDevice(k)} aria-label={`${k} preview`} data-testid={`device-${k}`}><Icon size={15} /></button>))}</div>
        <span className="text-xs text-[#9AA3B8] ml-auto">{dirty ? "Unsaved changes" : meta.published_at ? `Published ${fmtDate(meta.published_at)}` : ""}</span>
        <Link className={btnGhost} to={page.slug === "home" ? "/" : `/${page.slug}`} target="_blank" rel="noreferrer"><ExternalLink size={14} /> Live</Link>
        <button className={btnGhost} onClick={openVersions} data-testid="versions-btn"><History size={14} /> Versions</button>
        <button className={btnGhost} onClick={save} disabled={busy || !dirty} data-testid="save-draft-btn"><Save size={14} /> Save draft</button>
        <button className={btn} onClick={publish} data-testid="publish-btn"><Rocket size={14} /> Publish</button>
      </div>
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[260px_1fr_320px] min-h-0">
        <div className="border-r border-[#2a3558] overflow-y-auto dash-scroll p-3">
          <div className="flex mb-3 border border-[#2a3558] rounded-sm text-xs">
            {[["sections", "Sections", Layers], ["pages", "Pages", FileText], ["global", "Global", Palette]].map(([k, l, Icon]) => (
              <button key={k} className={`flex-1 py-2 flex items-center justify-center gap-1 ${tab === k ? "bg-[#D4AF37]/15 text-[#D4AF37]" : ""}`} onClick={() => { setTab(k); if (k === "global") setSel(null); }} data-testid={`designer-tab-${k}`}><Icon size={12} /> {l}</button>))}
          </div>
          {tab === "pages" ? <PagesTab draft={draft} setPages={(pages) => change({ ...draft, pages })} slug={page.slug} setSlug={(s) => { setSlug(s); setSel(null); }} />
            : <SectionsTab page={page} setPage={setPage} sel={sel} setSel={(id) => { setSel(id); setTab("sections"); }} />}
        </div>
        <div className="bg-[#070C1C] overflow-auto flex justify-center p-4">
          <iframe ref={frame} src="#/site-preview" title="Live preview" className="bg-[#0B132B] border border-[#2a3558] h-full transition-all duration-300" style={{ width: DEVICES[device][0], minHeight: 600 }} data-testid="designer-preview" />
        </div>
        <div className="border-l border-[#2a3558] overflow-y-auto dash-scroll p-4">
          {section && tab !== "global" ? <SectionPanel section={section} update={(s) => setPage({ ...page, sections: page.sections.map((x) => (x.id === s.id ? s : x)) })} />
            : <GlobalPanel draft={draft} setSettings={(settings) => change({ ...draft, settings })} page={page} setPage={setPage} isAdvancedAdmin={isAdvancedAdmin} />}
        </div>
      </div>
      <Modal open={versions !== null} onClose={() => setVersions(null)} title="Published versions">
        {versions?.length === 0 ? <p className="text-sm text-[#9AA3B8]">No versions yet — each publish creates one.</p> : versions?.map((v) => (
          <div key={v.id} className="flex justify-between items-center py-2 border-b border-[#2a3558]/60 text-sm">
            <span>{fmtDate(v.created_at)} · {v.by}{v.note && ` — ${v.note}`}</span>
            <span className="flex gap-2"><button className={btnGhost} onClick={async () => { await api.post(`/site/versions/${v.id}/restore`); toast.success("Version loaded into draft. Publish to make it live."); setVersions(null); load(); }} data-testid={`restore-version-${v.id}`}>Restore</button>
              <DeleteButton label="" what="this version" onConfirm={async () => { await api.delete(`/site/versions/${v.id}`); openVersions(); }} /></span>
          </div>
        ))}
      </Modal>
    </div>
  );
}
