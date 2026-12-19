import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Clock, GraduationCap, MessageCircle } from "lucide-react";
import { api, fileUrl, ytId, waLink } from "../lib/api";

export default function CourseDetail() {
  const { id } = useParams();
  const [course, setCourse] = useState(undefined);

  useEffect(() => {
    api
      .get(`/content/courses/${id}`)
      .then((r) => {
        setCourse(r.data);
        document.title = `${r.data.title} | Math Empire`;
      })
      .catch(() => setCourse(null));
  }, [id]);

  if (course === undefined) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center pt-24 font-display text-3xl text-[#D4AF37] animate-pulse">
        Σ
      </div>
    );
  }

  if (course === null) {
    return (
      <div className="min-h-[70vh] flex flex-col items-center justify-center gap-6 pt-24" data-testid="course-not-found">
        <p className="font-display text-5xl text-[#D4AF37]">Course not found</p>
        <Link to="/" className="me-btn">Back to Home</Link>
      </div>
    );
  }

  const cover = course.image || course.thumbnail;
  const videoId = ytId(course.intro_video || "");

  return (
    <section className="pt-32 pb-24 me-math-bg min-h-screen" data-testid="course-detail-page">
      <div className="max-w-[1100px] mx-auto px-6">
        <Link to="/" className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-[#D4AF37] hover:underline mb-8">
          <ArrowLeft size={14} /> Back to Courses
        </Link>

        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-10 items-start">
          <div>
            {cover ? (
              <div className="aspect-video overflow-hidden rounded-lg border border-[#D4AF37]/25 bg-[#141B18] mb-8">
                <img src={fileUrl(cover)} alt={course.title} className="w-full h-full object-cover" />
              </div>
            ) : (
              <div className="aspect-video rounded-lg border border-[#D4AF37]/25 bg-gradient-to-br from-[#141B18] to-[#0A0E0D] flex flex-col items-center justify-center mb-8">
                <GraduationCap size={56} className="text-[#D4AF37]/80" />
                <p className="font-display text-3xl text-[#FFFFF0] mt-3">{course.title}</p>
                <p className="text-xs uppercase tracking-[0.2em] text-[#D4AF37] mt-1">{course.category || course.class_level || "Mathematics Programme"}</p>
              </div>
            )}

            <p className="text-xs uppercase tracking-[0.28em] text-[#D4AF37]">
              {[course.category, course.class_level].filter(Boolean).join(" · ") || "Programme"}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-[#FFFFF0] mt-3">{course.title}</h1>
            <p className="mt-6 text-base md:text-lg leading-relaxed text-[#E6E4DA] whitespace-pre-wrap">
              {course.description || "Structured concept-based Mathematics preparation guided by Dr. Subrata Saha."}
            </p>

            {course.intro_video && (
              <div className="mt-10">
                <h2 className="font-display text-2xl text-[#FFFFF0] mb-4">Introduction Video</h2>
                <div className="aspect-video overflow-hidden rounded-lg border border-[#D4AF37]/25 bg-black">
                  {videoId ? (
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube.com/embed/${videoId}`}
                      title={`${course.title} intro`}
                      allowFullScreen
                    />
                  ) : (
                    <video className="w-full h-full" src={fileUrl(course.intro_video)} controls />
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="me-card p-7 space-y-5 sticky top-28">
            <p className="font-display text-2xl text-[#FFFFF0]">Course Details</p>
            <div className="space-y-4 text-sm">
              {course.class_level && (
                <div className="flex items-start gap-3">
                  <GraduationCap size={18} className="text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#9AA3B8]">Level / Category</p>
                    <p className="text-[#FFFFF0]">{[course.category, course.class_level].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
              )}
              {course.duration && (
                <div className="flex items-start gap-3">
                  <Clock size={18} className="text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#9AA3B8]">Duration</p>
                    <p className="text-[#FFFFF0]">{course.duration}</p>
                  </div>
                </div>
              )}
              {course.subjects && (
                <div className="flex items-start gap-3">
                  <BookOpen size={18} className="text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs uppercase tracking-wider text-[#9AA3B8]">Subjects</p>
                    <p className="text-[#FFFFF0]">{course.subjects}</p>
                  </div>
                </div>
              )}
              {course.fee && (
                <div className="pt-2 border-t border-[#D4AF37]/15">
                  <p className="text-xs uppercase tracking-wider text-[#9AA3B8]">Course Fee</p>
                  <p className="font-display text-3xl text-[#D4AF37] mt-1">{course.fee}</p>
                </div>
              )}
            </div>

            <div className="pt-4 space-y-3">
              <Link to={`/admission?course=${course.id}`} className="me-btn w-full justify-center" data-testid="course-detail-apply">
                Apply for Admission
              </Link>
              <a
                href={waLink("919612160236", `Hello! I would like to enquire about the ${course.title} course at Math Empire.`)}
                target="_blank"
                rel="noreferrer"
                className="me-btn me-btn-ghost w-full justify-center"
              >
                <MessageCircle size={16} /> Enquire on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
