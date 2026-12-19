from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from core import db, now, new_id, need, log, sanitize

router = APIRouter(prefix="/api")


def S(type_, props=None, style=None):
    return {"id": new_id()[:12], "type": type_, "visible": True, "props": props or {}, "style": style or {}}


BIO = ("Dr. Subrata Saha is an experienced Mathematics Educator, academic professional and mentor with over 25 years of "
       "experience in Mathematics teaching, higher education and teacher training. With a strong academic background and a "
       "deep passion for education, he has dedicated his professional journey to making Mathematics meaningful, engaging and "
       "accessible to students.\n\nHe is the founder of Math Empire – A School of Mathematics, an educational institution "
       "established with the vision of nurturing mathematical minds, strengthening conceptual understanding and preparing "
       "students for academic excellence and competitive examinations.\n\nThroughout his distinguished teaching career, "
       "Dr. Saha has served in various academic and educational roles. He is presently serving as an Assistant Professor at "
       "Bhavan’s Tripura Teacher Training College. He previously served as an Assistant Professor at Bhavan’s Tripura College "
       "of Science and Technology and as a Mathematics Teacher at a reputed CBSE-affiliated school. He also served as the "
       "School In-charge of the SOF International Mathematics Olympiad (IMO).\n\nHis academic qualifications and professional "
       "training reflect his commitment to continuous learning, educational development and academic excellence. His teaching "
       "expertise encompasses school-level Mathematics, advanced mathematical concepts, competitive examination preparation "
       "and mathematics education.")

CONTACT = {"heading": "Contact Math Empire", "phone": "+91 96121 60236", "whatsapp": "919612160236",
           "email": "subratasaha2015@gmail.com",
           "address": "Math Empire – A School of Mathematics, Ramnagar 3 (Opposite), Behind Priority Plus Medicals",
           "hours": "[Working hours — edit in Website Designer]",
           "mapQuery": "Ramnagar Road No 3, Agartala, Tripura", "socials": "",
           "guidance": "Academic Guidance: Dr. Subrata Saha, Founder of Math Empire."}


def default_pages():
    return [
        {"slug": "home", "title": "Home", "published": True, "show_in_nav": True, "nav_order": 1,
         "seo": {"title": "Math Empire – A School of Mathematics | Dr. Subrata Saha",
                 "description": "Mathematics for Classes VIII–XII: CBSE, TBSE, ICSE, ISC, Olympiad, IIT Foundation, JEE Main & Advanced, WBJEE, BITSAT, VITEEE, TBJEE."},
         "sections": [
             S("hero", {"eyebrow": "Founded by Dr. Subrata Saha · 25+ years of teaching", "heading": "Building Mathematical Minds, Inspiring Future Excellence",
                        "subheading": "Math Empire – A School of Mathematics offers concept-based Mathematics education for Classes VIII to XII, Board examinations, Olympiads, IIT Foundation and JEE.",
                        "image": "", "imageCaption": "Dr. Subrata Saha · Founder", "primaryText": "Explore Courses", "primaryLink": "/#courses",
                        "secondaryText": "Apply for Admission", "secondaryLink": "/admission", "layout": "image-right"}),
             S("stats", {"heading": "Math Empire at a glance"}),
             S("text", {"eyebrow": "The Institute", "heading": "About Math Empire",
                        "body": "Founded under the academic vision and guidance of Dr. Subrata Saha, Math Empire is a dedicated Mathematics institute offering quality mathematical education to students from Classes VIII to XII.\n\nThe institute focuses on developing conceptual clarity, logical reasoning, analytical thinking and advanced problem-solving skills through structured teaching and individual attention."}),
             S("collection", {"source": "courses", "anchor": "courses", "eyebrow": "Programmes", "heading": "Featured Courses", "limit": 12, "showFilters": True}),
             S("collection", {"source": "toppers", "anchor": "toppers", "eyebrow": "Pride of Math Empire", "heading": "Our Toppers", "limit": 10}),
             S("collection", {"source": "achievements", "anchor": "achievers", "eyebrow": "Hall of Excellence", "heading": "OUR ACHIEVERS & ACHIEVEMENTS", "limit": 8}),
             S("collection", {"source": "videos", "eyebrow": "Classroom", "heading": "Featured Classroom Videos", "limit": 3}),
             S("collection", {"source": "testimonials", "eyebrow": "Voices", "heading": "What Our Students Say", "limit": 3}),
             S("quote", {"text": "Mathematics becomes easier when concepts become clear, confidence grows and practice becomes a habit.",
                         "author": "Dr. Subrata Saha"}),
             S("cta", {"heading": "Begin your journey with Math Empire", "body": "Admissions are open for Classes VIII to XII.",
                       "buttonText": "Apply for Admission", "buttonLink": "/admission", "secondaryText": "Explore Courses", "secondaryLink": "/#courses"}),
         ]},
        {"slug": "about", "title": "About", "published": True, "show_in_nav": True, "nav_order": 2,
         "seo": {"title": "About Dr. Subrata Saha | Math Empire", "description": "Founder of Math Empire, Mathematics Educator, Assistant Professor and Mentor."},
         "sections": [
             S("image_text", {"eyebrow": "Founder of Math Empire | Mathematics Educator | Assistant Professor | Mentor",
                              "heading": "Dr. Subrata Saha", "body": BIO, "image": "", "imagePosition": "left"}),
             S("list", {"eyebrow": "Credentials", "heading": "Academic Qualifications & Professional Credentials",
                        "intro": "These qualifications and credentials represent his academic journey and commitment to professional development.",
                        "items": "M.Sc. – Master of Science\nM.Ed. – Master of Education\nPh.D. – Doctor of Philosophy\nSLET – State Level Eligibility Test\nGATE – Graduate Aptitude Test in Engineering\nPGDEMA\nPGDET\nCIG\nMOOC – London"},
               {"columns": 3}),
             S("list", {"eyebrow": "25+ Years", "heading": "Professional Experience",
                        "items": "Presently serving as Assistant Professor at Bhavan’s Tripura Teacher Training College.\nFormer Assistant Professor at Bhavan’s Tripura College of Science and Technology.\nFormer Mathematics Teacher at a reputed CBSE-affiliated school.\nFormer School In-charge of the SOF International Mathematics Olympiad (IMO).\nFounder and academic mentor of Math Empire."},
               {"columns": 1}),
             S("list", {"eyebrow": "Expertise", "heading": "Areas of Expertise",
                        "items": "Mathematics Education and Conceptual Learning\nCBSE, TBSE, ICSE and ISC Board Examination Preparation\nMathematics Olympiad Training\nIIT Foundation Programmes\nJEE Main and JEE Advanced Preparation\nWBJEE, BITSAT, VITEEE and TBJEE Preparation\nLogical Reasoning and Analytical Thinking\nAdvanced Mathematical Problem-Solving\nTeacher Training and Educational Methodology"},
               {"columns": 3}),
             S("quote", {"text": "I believe that every student can excel in Mathematics through proper guidance, conceptual clarity and consistent practice.",
                         "author": "Dr. Subrata Saha — My Teaching Philosophy"}),
             S("text", {"eyebrow": "Philosophy", "heading": "Concept-based, real-life, activity-driven",
                        "body": "Dr. Saha's teaching philosophy emphasises concept-based learning, real-life applications, activity-based teaching and practical examples to make Mathematics meaningful and engaging.\n\nRather than encouraging rote memorisation, he focuses on developing logical reasoning, analytical thinking, creativity and advanced problem-solving abilities. His approach aims to nurture confidence, independent thinking and a genuine interest in Mathematics.\n\nHe believes that Mathematics is not merely a subject to be studied but a powerful tool for developing intelligence, reasoning and problem-solving skills that students can apply throughout their lives."}),
             S("list", {"eyebrow": "Math Empire – A School of Mathematics", "heading": "Comprehensive preparation for",
                        "intro": "Through concept-based learning, advanced mathematical training and personalised academic guidance, Math Empire strives to help students achieve their academic ambitions and prepare for future opportunities.",
                        "items": "CBSE, TBSE, ICSE and ISC Board Examinations\nMathematics Olympiads\nIIT Foundation Programmes\nJEE Main and JEE Advanced (IIT-JEE)\nWBJEE\nBITSAT\nVITEEE\nTBJEE and other engineering entrance examinations"},
               {"columns": 2}),
             S("text", {"eyebrow": "Vision & Mission", "heading": "Vision",
                        "body": "To develop confident, creative and logically strong mathematical thinkers who can excel in academics and contribute meaningfully to society.\n\nMission: To provide quality Mathematics education through conceptual clarity, innovative teaching methodologies, individual attention and continuous academic guidance."}),
             S("cta", {"heading": "MATH EMPIRE – Where Concepts Build Confidence and Excellence Begins!",
                       "body": "Under the academic leadership of Dr. Subrata Saha, Math Empire continues its commitment to nurturing young mathematical minds.",
                       "buttonText": "Apply for Admission", "buttonLink": "/admission"}),
         ]},
        *[{"slug": s, "title": t, "published": True, "show_in_nav": True, "nav_order": o,
           "seo": {"title": f"{t} | Math Empire", "description": d},
           "sections": [S("page_header", {"eyebrow": "Math Empire", "heading": t, "body": d}),
                        S("collection", {"source": src, "heading": "", "limit": 200, "showFilters": True})]}
          for s, t, o, src, d in [
              ("toppers", "Toppers", 3, "toppers", "Celebrating our outstanding toppers at Math Empire."),
              ("achievers", "Achievers & Achievements", 4, "achievements", "Our achievers, examination results, awards, videos and certificates."),
              ("videos", "Videos", 5, "videos", "Classroom videos and lessons from Math Empire."),
              ("gallery", "Gallery", 6, "gallery", "Events, classroom activities and institute celebrations."),
              ("books", "Books", 7, "books", "Books and study resources by Math Empire."),
          ]],
        {"slug": "contact", "title": "Contact", "published": True, "show_in_nav": True, "nav_order": 8,
         "seo": {"title": "Contact | Math Empire", "description": "Phone / WhatsApp +91 96121 60236 · Ramnagar 3, Behind Priority Plus Medicals."},
         "sections": [S("page_header", {"eyebrow": "Get in touch", "heading": "Contact", "body": "We would love to hear from you."}),
                      S("contact", dict(CONTACT))]},
    ]


DEFAULT_SETTINGS = {
    "site_name": "MATH EMPIRE", "tagline": "A School of Mathematics", "logo_url": "/brand/logo.png", "favicon": "",
    "founder_photo": "/brand/founder.jpg",
    "theme": {"navy": "#0A0E0D", "charcoal": "#141B18", "ivory": "#FFFFF0", "gold": "#D4AF37", "text": "#E6E4DA",
              "muted": "#A3ABA6", "headingFont": "Cinzel", "bodyFont": "Plus Jakarta Sans",
              "buttonRadius": 999, "cardRadius": 12, "buttonHover": "#E6C65A"},
    "header": {"bg": "rgba(10,14,13,0.88)", "textColor": "#E8E6DA", "showAdmission": True, "sticky": True},
    "footer": {"bg": "#070A09", "text": "MATH EMPIRE – Where Concepts Build Confidence and Excellence Begins!",
               "copyright": "Math Empire – A School of Mathematics"},
    "contact": CONTACT,
    "seo": {"title": "Math Empire – A School of Mathematics", "description": "Mathematics institute by Dr. Subrata Saha.", "keywords": "math tuition, JEE, CBSE, Olympiad, Agartala"},
}


async def ensure_site():
    if not await db.websiteSettings.find_one({"id": "main"}):
        snap = {"settings": DEFAULT_SETTINGS, "pages": default_pages()}
        await db.websiteSettings.insert_one({"id": "main", "draft": snap, "published": snap, "updated_at": now()})


@router.get("/site/public")
async def site_public():
    await ensure_site()
    doc = await db.websiteSettings.find_one({"id": "main"}, {"_id": 0})
    pub = doc["published"]
    return {"settings": pub["settings"], "pages": [p for p in pub["pages"] if p.get("published")]}


@router.get("/site/draft")
async def site_draft(user=Depends(need("manage_website"))):
    await ensure_site()
    doc = await db.websiteSettings.find_one({"id": "main"}, {"_id": 0})
    return {"draft": doc["draft"], "updated_at": doc.get("updated_at"), "published_at": doc.get("published_at")}


class DraftIn(BaseModel):
    settings: dict
    pages: list[dict]


def _validate(body: DraftIn):
    data = sanitize(body.model_dump())
    slugs = set()
    for p in data["pages"]:
        if not p.get("slug") or p["slug"] in slugs or p["slug"] in ("admission", "login", "dashboard", "student", "api"):
            raise HTTPException(400, f"Invalid or duplicate page URL: {p.get('slug')}")
        slugs.add(p["slug"])
    if "home" not in slugs:
        raise HTTPException(400, "The Home page cannot be removed")
    return data


@router.put("/site/draft")
async def save_draft(body: DraftIn, user=Depends(need("manage_website"))):
    data = _validate(body)
    await db.websiteSettings.update_one({"id": "main"}, {"$set": {"draft": data, "updated_at": now()}})
    await log(user, "site_save_draft")
    return {"ok": True, "updated_at": now()}


class PublishIn(BaseModel):
    note: str = ""


@router.post("/site/publish")
async def publish(body: PublishIn, user=Depends(need("manage_website"))):
    doc = await db.websiteSettings.find_one({"id": "main"})
    await db.websiteSettings.update_one({"id": "main"}, {"$set": {"published": doc["draft"], "published_at": now()}})
    await db.websiteVersions.insert_one({"id": new_id(), "created_at": now(), "by": user["name"],
                                         "note": body.note[:200], "snapshot": doc["draft"]})
    await log(user, "site_publish", body.note)
    return {"ok": True}


@router.get("/site/versions")
async def versions(user=Depends(need("manage_website"))):
    return await db.websiteVersions.find({}, {"_id": 0, "snapshot": 0}).sort("created_at", -1).to_list(100)


@router.post("/site/versions/{vid}/restore")
async def restore_version(vid: str, user=Depends(need("manage_website"))):
    v = await db.websiteVersions.find_one({"id": vid})
    if not v:
        raise HTTPException(404, "Version not found")
    await db.websiteSettings.update_one({"id": "main"}, {"$set": {"draft": v["snapshot"], "updated_at": now()}})
    await log(user, "site_restore_version", v["created_at"])
    return {"ok": True}


@router.delete("/site/versions/{vid}")
async def delete_version(vid: str, user=Depends(need("manage_website"))):
    await db.websiteVersions.delete_one({"id": vid})
    return {"ok": True}


class ThemeIn(BaseModel):
    name: str
    theme: dict


@router.get("/site/themes")
async def themes(user=Depends(need("manage_website"))):
    return await db.websiteThemes.find({}, {"_id": 0}).sort("created_at", -1).to_list(100)


@router.post("/site/themes")
async def save_theme(body: ThemeIn, user=Depends(need("manage_website"))):
    t = {"id": new_id(), "name": sanitize(body.name), "theme": sanitize(body.theme), "created_at": now()}
    await db.websiteThemes.insert_one(dict(t))
    return t


@router.delete("/site/themes/{tid}")
async def delete_theme(tid: str, user=Depends(need("manage_website"))):
    await db.websiteThemes.delete_one({"id": tid})
    return {"ok": True}
