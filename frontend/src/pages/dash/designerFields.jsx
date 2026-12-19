import { FileInput, inp } from "../../components/dash/ui";
import { FONT_OPTIONS } from "../../lib/site";

const ctx = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
export function toHex(v) {
  if (!v || !ctx) return "#000000";
  ctx.fillStyle = "#000000";
  ctx.fillStyle = v;
  return ctx.fillStyle.startsWith("#") ? ctx.fillStyle : "#000000";
}
function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (mx + mn) / 2;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

export function ColorField({ value, onChange, testid }) {
  const hex = toHex(value);
  const rgb = hexToRgb(hex);
  return (
    <div className="space-y-1">
      <div className="flex gap-2 items-center">
        <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} className="w-9 h-9 bg-transparent border border-[#2a3558] rounded-sm cursor-pointer" data-testid={testid} aria-label="Pick colour" />
        <input className={inp} value={value || ""} placeholder="#hex, rgb(), hsl()" onChange={(e) => onChange(e.target.value)} data-testid={testid && `${testid}-text`} />
        {value && <button type="button" className="text-xs text-[#9AA3B8]" onClick={() => onChange("")} aria-label="Clear colour">✕</button>}
      </div>
      {value && <div className="flex gap-1 text-[10px] font-mono-me text-[#6b7491]">
        {[hex, `rgb(${rgb.join(", ")})`, rgbToHsl(rgb)].map((f) => <button type="button" key={f} className="hover:text-[#D4AF37]" onClick={() => onChange(f)}>{f}</button>)}
      </div>}
    </div>
  );
}

export function Field({ f, value, onChange }) {
  const id = `prop-${f.key}`;
  let ctl;
  if (f.type === "color") ctl = <ColorField value={value} onChange={onChange} testid={id} />;
  else if (f.type === "textarea") ctl = <textarea className={inp} rows={f.rows || 4} value={value || ""} onChange={(e) => onChange(e.target.value)} data-testid={id} />;
  else if (f.type === "select") ctl = <select className={inp} value={value ?? ""} onChange={(e) => onChange(e.target.value)} data-testid={id}><option value="">Default</option>{f.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
  else if (f.type === "font") ctl = <select className={inp} value={value || ""} onChange={(e) => onChange(e.target.value)} data-testid={id}>{FONT_OPTIONS.map((o) => <option key={o}>{o}</option>)}</select>;
  else if (f.type === "number") ctl = <input type="number" className={inp} value={value ?? ""} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))} data-testid={id} />;
  else if (f.type === "range") ctl = <div className="flex items-center gap-2"><input type="range" min={f.min} max={f.max} step={f.step} value={value ?? f.def} onChange={(e) => onChange(Number(e.target.value))} className="flex-1 accent-[#D4AF37]" data-testid={id} /><span className="text-xs w-10">{value ?? f.def}</span></div>;
  else if (f.type === "bool") ctl = <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} data-testid={id} /> {f.hint || "Enabled"}</label>;
  else if (f.type === "image") ctl = <><FileInput value={value} onChange={onChange} testid={id} /><input className={`${inp} mt-1`} placeholder="or paste image URL" value={value || ""} onChange={(e) => onChange(e.target.value)} /></>;
  else if (f.type === "video") ctl = <><FileInput value={value} onChange={onChange} accept="video/mp4,video/webm" testid={id} /><input className={`${inp} mt-1`} placeholder="or paste MP4 URL" value={value || ""} onChange={(e) => onChange(e.target.value)} /></>;
  else ctl = <input className={inp} value={value || ""} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} data-testid={id} />;
  return (
    <label className="block">
      <span className="text-[11px] uppercase tracking-wider text-[#9AA3B8]">{f.label}</span>
      <div className="mt-1">{ctl}</div>
    </label>
  );
}

const F = (key, label, type = "text", extra = {}) => ({ key, label, type, ...extra });
const BTN = [F("buttonText", "Button text"), F("buttonLink", "Button link", "text", { placeholder: "/admission" })];

export const SECTION_TYPES = {
  hero: { label: "Hero", fields: [F("eyebrow", "Small heading"), F("heading", "Heading", "textarea", { rows: 2 }), F("subheading", "Description", "textarea"), F("image", "Image (default: founder photo)", "image"),
    F("imageCaption", "Image caption"), F("layout", "Layout", "select", { options: ["image-right", "image-left", "center"] }), F("primaryText", "Primary button text"), F("primaryLink", "Primary button link"),
    F("secondaryText", "Secondary button text"), F("secondaryLink", "Secondary button link")] },
  text: { label: "Heading + Paragraphs", fields: [F("eyebrow", "Small heading"), F("heading", "Heading"), F("body", "Paragraphs (blank line between)", "textarea", { rows: 8 }), ...BTN] },
  list: { label: "List / Cards", fields: [F("eyebrow", "Small heading"), F("heading", "Heading"), F("intro", "Intro", "textarea", { rows: 2 }), F("items", "Items (one per line)", "textarea", { rows: 8 })] },
  image_text: { label: "Image + Text", fields: [F("eyebrow", "Small heading"), F("heading", "Heading"), F("body", "Paragraphs", "textarea", { rows: 8 }), F("image", "Image (default: founder photo)", "image"),
    F("imageCaption", "Image caption"), F("imagePosition", "Image position", "select", { options: ["left", "right"] }), ...BTN] },
  stats: { label: "Live Statistics", fields: [F("heading", "Heading")] },
  collection: { label: "Content Collection", fields: [F("source", "Show", "select", { options: ["courses", "toppers", "achievers", "achievements", "videos", "gallery", "books", "testimonials"] }),
    F("eyebrow", "Small heading"), F("heading", "Heading"), F("limit", "Max items", "number"), F("showFilters", "Category filters", "bool", { hint: "Show category filter buttons" }), F("anchor", "Anchor id (for links like /#courses)")] },
  quote: { label: "Quote", fields: [F("text", "Quote", "textarea"), F("author", "Author")] },
  cta: { label: "Call to Action", fields: [F("heading", "Heading"), F("body", "Text", "textarea", { rows: 2 }), ...BTN, F("secondaryText", "Second button text"), F("secondaryLink", "Second button link")] },
  media: { label: "Video / Image", fields: [F("eyebrow", "Small heading"), F("heading", "Heading"), F("videoUrl", "YouTube link"), F("image", "Or image", "image"), F("body", "Caption", "textarea", { rows: 2 }), ...BTN] },
  contact: { label: "Contact Details + Map", fields: [F("heading", "Heading"), F("phone", "Phone"), F("whatsapp", "WhatsApp number"), F("email", "Email"), F("address", "Address", "textarea", { rows: 2 }),
    F("hours", "Working hours"), F("mapQuery", "Google Maps search / address"), F("socials", "Social links (Name|URL per line)", "textarea", { rows: 3 }), F("guidance", "Note")] },
  page_header: { label: "Page Header", fields: [F("eyebrow", "Small heading"), F("heading", "Title"), F("body", "Description", "textarea", { rows: 2 })] },
};

export const STYLE_GROUPS = [
  ["Background", [F("bgColor", "Background colour", "color"), F("gradientFrom", "Gradient from", "color"), F("gradientTo", "Gradient to", "color"),
    F("gradientDir", "Gradient direction", "select", { options: ["to right", "to bottom", "135deg", "45deg", "to top right", "180deg"] }), F("bgImage", "Background image", "image"),
    F("overlay", "Image darkness", "range", { min: 0, max: 1, step: 0.05, def: 0.6 }), F("bgVideo", "Background video (MP4)", "video")]],
  ["Typography", [F("headingColor", "Heading colour", "color"), F("textColor", "Text colour", "color"), F("accentColor", "Accent colour", "color"), F("headingSize", "Heading size (px)", "number"), F("bodySize", "Paragraph size (px)", "number"),
    F("align", "Alignment", "select", { options: ["left", "center", "right"] })]],
  ["Layout & Spacing", [F("paddingY", "Vertical padding (px)", "number"), F("minHeight", "Section height (px)", "number"), F("maxWidth", "Content width (px)", "number", { placeholder: "1200" }),
    F("columns", "Grid columns", "select", { options: [1, 2, 3, 4] }), F("imageWidth", "Image width (px)", "number")]],
  ["Cards", [F("cardBg", "Card background", "color"), F("cardBorder", "Card border colour", "color"), F("cardRadius", "Card radius (px)", "number"), F("shadow", "Shadow", "select", { options: ["none", "sm", "lg"] })]],
  ["Buttons", [F("buttonBg", "Button colour", "color"), F("buttonText", "Button text colour", "color"), F("buttonHover", "Hover colour", "color"), F("buttonRadius", "Button radius (px)", "number")]],
];

export const THEME_FIELDS = [F("navy", "Primary background", "color"), F("charcoal", "Surface / card", "color"), F("ivory", "Headings", "color"), F("text", "Body text", "color"),
  F("muted", "Muted text", "color"), F("gold", "Accent / buttons", "color"), F("buttonHover", "Button hover", "color"), F("headingFont", "Heading font", "font"), F("bodyFont", "Body font", "font"),
  F("buttonRadius", "Button radius (px)", "number"), F("cardRadius", "Card radius (px)", "number")];

export const defaultProps = (type) => ({
  hero: { heading: "New hero heading", subheading: "Describe this section.", primaryText: "Apply for Admission", primaryLink: "/admission", layout: "image-right" },
  text: { heading: "New heading", body: "Write your paragraph here." },
  list: { heading: "New list", items: "First item\nSecond item\nThird item" },
  image_text: { heading: "New heading", body: "Write your text here.", imagePosition: "left" },
  stats: { heading: "At a glance" },
  collection: { source: "courses", heading: "Our Courses", limit: 6 },
  quote: { text: "Your quote here.", author: "" },
  cta: { heading: "Ready to begin?", buttonText: "Apply now", buttonLink: "/admission" },
  media: { heading: "Watch", videoUrl: "" },
  contact: {},
  page_header: { heading: "Page title", eyebrow: "Math Empire" },
}[type] || {});
