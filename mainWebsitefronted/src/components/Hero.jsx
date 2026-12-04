import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Phone,
  MessageCircle,
  Award,
  Zap,
  CheckCircle2,
  Calendar,
  X,
  ArrowRight,
  Download,
  GraduationCap,
  Sparkles,
  ShieldCheck,
  Clock,
  BookOpen
} from 'lucide-react';
import { RankersPathBrandLogo } from './RankersPathLogo';
import RsatLogo from './RsatLogo';

export default function Hero({ cmsContent, onOpenRankX, onOpenRSAT, onOpenEnquiry, onOpenAdmission }) {
  // Slider state
  const [currentSlide, setCurrentSlide] = useState(0);
  const waNum = String(cmsContent?.whatsappNumber || '919131435511').replace(/\D/g, '');
  const nextBatchDate = cmsContent?.nextBatchDate || '24 June 2026';
  const dropperNotice = cmsContent?.dropperBatchAlert || 'Zero distraction, dedicated 1:1 doubt clearance, and personalized rank mentoring by senior Kota legends.';
  const instituteQuote = cmsContent?.instituteQuote || 'Student aur parents ka vishwas — RankersPath banaye har baccha khaas';

  // 4 Panoramic Slides (Panoramic Banner Carousel)
  const slides = [
    {
      id: 1,
      bgGradient: 'from-[#FFB800] via-[#FBBF24] to-[#F59E0B]',
      badge: null,
      tagline: 'Safalta Ka Sankalp',
      titleHighlight: 'RANKERSPATH',
      titleSub: 'AT',
      cityName: 'Indore',
      subtitle: instituteQuote,
      features: [`Next Batch: ${nextBatchDate}`, 'Vijay Nagar Main Campus, Indore', '25+ Yrs Exp. Core Founding Mentors'],
      ctaText: 'Register for RANKEX 2027',
      ctaAction: onOpenRankX,
      secondaryText: 'Apply for Admission',
      secondaryAction: onOpenAdmission
    },
    {
      id: 2,
      bgGradient: 'from-[#0B1B3D] via-[#102A5C] to-[#0B1B3D]',
      isDark: true,
      badge: 'SCHOLARSHIP ENTRANCE EXAM',
      titleHighlight: 'RANKEX 2027',
      titleSub: 'WIN UP TO',
      cityName: '100% Scholarship',
      subtitle: 'Appear Online or Offline at Indore campus. Win tuition fee waivers and merit cash awards.',
      features: ['Vijay Nagar Main Campus & Online CBT', 'Digital Admit Card with QR', '100% Tuition Fee Scholarship'],
      ctaText: 'Register for RANKEX',
      ctaAction: onOpenRankX,
      secondaryText: 'Take RSAT Exam',
      secondaryAction: onOpenRSAT
    },
    {
      id: 3,
      bgGradient: 'from-[#0284C7] via-[#0369A1] to-[#075985]',
      isDark: true,
      badge: 'INSTANT ONLINE CBT',
      titleHighlight: 'RSAT 2026',
      titleSub: 'ONLINE TEST',
      cityName: 'Immediate Score',
      subtitle: '30-minute Computer-Based Test right from your mobile or PC. Instant score analysis and scholarship coupons.',
      features: ['JEE / NEET Pattern & +4/-1 Marking', 'Anti-Cheat Protected', 'Detailed Answer Explanations'],
      ctaText: 'Start RSAT Online Exam',
      ctaAction: onOpenRSAT,
      secondaryText: 'Check Offline Dates',
      secondaryAction: onOpenRankX
    },
    {
      id: 4,
      bgGradient: 'from-[#FFB800] via-[#F59E0B] to-[#D97706]',
      badge: 'UPCOMING BATCH ALERT',
      titleHighlight: 'NEET & JEE',
      titleSub: 'DROPPER BATCH',
      cityName: nextBatchDate,
      subtitle: dropperNotice,
      features: ['Led by Founding Mentors', 'Daily 1 Hr Doubt Resolution', 'Limited 30–40 Seats per Batch'],
      ctaText: 'Enquire for Dropper Batch',
      ctaAction: onOpenEnquiry,
      secondaryText: 'Download Syllabus',
      secondaryAction: () => {
        window.open(`https://wa.me/${waNum}?text=Hi%2C%20please%20send%20me%20the%20Dropper%20Batch%20syllabus%20and%20fee%20structure.`, '_blank');
      }
    }
  ];

  // Auto slide interval
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [slides.length]);

  const prevSlide = () => {
    setCurrentSlide((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  };

  return (
    <div className="w-full bg-[#FCFCFC]" id="hero">

      {/* ============================================================== */}
      {/* 1. HERO PANORAMIC BANNER CAROUSEL */}
      {/* ============================================================== */}
      <div className="relative w-full overflow-hidden bg-slate-900 select-none">
        
        {/* Slides Track */}
        <div
          className="flex transition-transform duration-700 ease-in-out"
          style={{ transform: `translateX(-${currentSlide * 100}%)` }}
        >
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              className={`min-w-full relative flex items-center justify-between pt-8 pb-16 sm:py-16 lg:py-20 px-4 sm:px-14 lg:px-20 bg-gradient-to-r ${slide.bgGradient}`}
            >
              {/* Decorative Subtle Patterns */}
              <div className="absolute inset-0 bg-white/5 opacity-40 pointer-events-none"></div>

              <div className="max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
                
                {/* Left Text & Big Headline */}
                <div className="lg:col-span-7 space-y-4 text-center lg:text-left">
                  {/* Eyebrow Badge (if defined for the slide) */}
                  {slide.badge && (
                    <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider ${
                      slide.isDark ? 'bg-white/15 text-brand-yellow border border-white/20' : 'bg-brand-navy text-brand-yellow shadow-sm'
                    }`}>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{slide.badge}</span>
                    </div>
                  )}

                  {/* Main Banner Headline with Stylish "Indore" */}
                  <div className="space-y-1">
                    <h1 className={`text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-none uppercase ${
                      slide.isDark ? 'text-white' : 'text-brand-navy'
                    }`}>
                      {slide.id === 1 ? (
                        <span className="inline-flex items-center max-w-full">
                          <RankersPathBrandLogo className="h-9 sm:h-14 lg:h-16 max-w-full w-auto inline-block drop-shadow-md select-none" />
                        </span>
                      ) : slide.id === 2 ? (
                        <span className="inline-flex items-center">
                          <img
                            src="/assets/web/rankex-2027-logo.png"
                            alt="RANKEX 2027 — Excellence Exam"
                            className="h-12 sm:h-16 lg:h-20 w-auto object-contain drop-shadow-xl select-none"
                            draggable="false"
                          />
                        </span>
                      ) : slide.id === 3 ? (
                        <span className="inline-flex items-center bg-white/95 px-3.5 py-1.5 rounded-2xl shadow-xl">
                          <RsatLogo className="h-10 sm:h-14 lg:h-16 w-auto drop-shadow-xs" />
                        </span>
                      ) : (
                        slide.titleHighlight
                      )}
                      <span className="sr-only"> — Best NEET &amp; IIT-JEE Coaching Institute in Indore | Vijay Nagar Main Campus</span>
                    </h1>
                    <div className="flex items-center justify-center lg:justify-start gap-3">
                      <span className={`text-xl sm:text-2xl font-black uppercase tracking-wider ${
                        slide.isDark ? 'text-slate-200' : 'text-slate-800'
                      }`}>
                        {slide.titleSub}
                      </span>
                      <span className={`font-serif italic text-3xl sm:text-5xl font-black underline decoration-4 underline-offset-4 ${
                        slide.isDark
                          ? 'text-amber-300 decoration-amber-400 drop-shadow-[0_2px_14px_rgba(251,191,36,0.45)]'
                          : 'text-[#0B1B3D] decoration-brand-yellow'
                      }`}>
                        {slide.cityName}
                      </span>
                    </div>

                    {/* Tagline placed directly below RANKERSPATH at Indore */}
                    {slide.tagline && (
                      <div className="pt-2 flex justify-center lg:justify-start">
                        <span className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs sm:text-sm font-black uppercase tracking-wider ${
                          slide.isDark ? 'bg-white/15 text-brand-yellow border border-white/20' : 'bg-brand-navy text-brand-yellow shadow-md'
                        }`}>
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{slide.tagline}</span>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Subtitle */}
                  <p className={`text-base sm:text-xl font-medium max-w-xl mx-auto lg:mx-0 leading-snug ${
                    slide.isDark ? 'text-slate-200' : 'text-slate-900'
                  }`}>
                    {slide.subtitle}
                  </p>

                  {/* Bullet Highlights */}
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-1">
                    {slide.features.map((feat, fIdx) => (
                      <span
                        key={fIdx}
                        className={`text-xs font-bold px-3 py-1 rounded-lg flex items-center gap-1.5 ${
                          slide.isDark ? 'bg-white/10 text-white border border-white/10' : 'bg-white/70 text-brand-navy border border-black/10'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-brand-yellow" />
                        <span>{feat}</span>
                      </span>
                    ))}
                  </div>

                  {/* CTAs */}
                  <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-3">
                    <button
                      onClick={slide.ctaAction}
                      className="px-6 py-3 bg-[#0B1B3D] hover:bg-[#142B5C] text-brand-yellow rounded-xl font-black text-xs sm:text-sm uppercase tracking-wider shadow-xl transition transform hover:-translate-y-0.5 flex items-center gap-2"
                    >
                      <span>{slide.ctaText}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    {slide.secondaryLink ? (
                      <a
                        href={slide.secondaryLink}
                        className={`px-5 py-3 rounded-xl font-bold text-xs sm:text-sm uppercase tracking-wider transition border ${
                          slide.isDark ? 'bg-white/10 hover:bg-white/20 text-white border-white/20' : 'bg-white/40 hover:bg-white/60 text-brand-navy border-black/20'
                        }`}
                      >
                        {slide.secondaryText}
                      </a>
                    ) : (
                      <button
                        onClick={slide.secondaryAction}
                        className={`px-5 py-3 rounded-xl font-bold text-xs sm:text-sm uppercase tracking-wider transition border ${
                          slide.isDark ? 'bg-white/10 hover:bg-white/20 text-white border-white/20' : 'bg-white/40 hover:bg-white/60 text-brand-navy border-black/20'
                        }`}
                      >
                        {slide.secondaryText}
                      </button>
                    )}
                  </div>
                </div>

                {/* Right: Authentic Faculty & Student Visual Spotlight */}
                <div className="lg:col-span-5 relative flex justify-center">
                  <div className="relative max-w-md w-full">
                    {/* Glowing Photo Card Frame */}
                    <div className="rounded-3xl overflow-hidden shadow-2xl border-4 border-white/60 bg-white group">
                      <img
                        src="/assets/web/faculty-team-full.png"
                        alt="RankersPath Mentors of AIR 1 to 100 Indore"
                        className="w-full h-auto object-contain max-h-[320px] mx-auto transform group-hover:scale-105 transition duration-500 bg-white"
                      />
                      
                      {/* Caption Badge - Clean and uncluttered so photo is not covered */}
                      <div className="py-2.5 px-3 bg-brand-navy text-white text-center">
                        <p className="text-xs font-black uppercase text-brand-yellow tracking-wider">
                          25+ Yrs Exp. Top Founding Mentors
                        </p>
                      </div>
                    </div>

                    {/* Floating Corner Badge */}
                    <div className="absolute -top-3 right-2 sm:-right-3 bg-white text-brand-navy px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full shadow-xl font-black text-[11px] sm:text-xs uppercase tracking-wider border-2 border-brand-yellow flex items-center gap-1.5 z-10">
                      <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-brand-yellow" />
                      <span>Mentors of AIR 1 to 100</span>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          ))}
        </div>

        {/* Carousel Arrow Controls */}
        <button
          type="button"
          onClick={prevSlide}
          className="absolute bottom-2.5 left-3 sm:left-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center transition backdrop-blur-sm z-20 cursor-pointer"
          aria-label="Previous slide"
        >
          <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        <button
          type="button"
          onClick={nextSlide}
          className="absolute bottom-2.5 right-3 sm:right-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/45 hover:bg-black/70 text-white flex items-center justify-center transition backdrop-blur-sm z-20 cursor-pointer"
          aria-label="Next slide"
        >
          <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* Dot Indicators */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
          {slides.map((_, dotIdx) => (
            <button
              key={dotIdx}
              onClick={() => setCurrentSlide(dotIdx)}
              className={`h-2.5 rounded-full transition-all ${
                currentSlide === dotIdx ? 'w-8 bg-brand-navy border border-brand-yellow' : 'w-2.5 bg-white/50 hover:bg-white'
              }`}
              aria-label={`Go to slide ${dotIdx + 1}`}
            />
          ))}
        </div>

      </div>

    </div>
  );
}

