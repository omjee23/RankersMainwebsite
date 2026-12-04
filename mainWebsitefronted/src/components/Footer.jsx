import React from 'react';
import { Phone, Mail, MapPin, Clock, MessageCircle, ExternalLink } from 'lucide-react';

const InstagramIcon = ({ className = 'w-4 h-4' }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

export default function Footer({
  cmsContent,
  onOpenRankX,
  onOpenRSAT,
  onOpenRefundPolicy,
  onOpenAdmission,
  onOpenTestSeries,
  onOpenCoursePage,
  onOpenCashfreePortal,
  onOpenAbout,
  onOpenTeam,
  onOpenLogin,
  onNavigateSection
}) {
  const currentYear = new Date().getFullYear();
  const helplinePrimary = cmsContent?.helplinePhone || '9131435511';
  const helplineSecondary = cmsContent?.secondaryPhone || '7974546310';
  const primaryDigits = helplinePrimary.replace(/\D/g, '').slice(-10);
  const secondaryDigits = helplineSecondary.replace(/\D/g, '').slice(-10);
  const whatsappNum = String(cmsContent?.whatsappNumber || '919131435511').replace(/\D/g, '');
  const campusEmail = cmsContent?.email || 'info@rankerspath.in';
  const campusAddress =
    cmsContent?.address ||
    'HQ City Walk, Block A, 129, Scheme No. 54, Near Satya Sai Square, Vijay Nagar, Indore, M.P. - 452010';

  const handleAction = (action, sectionId, e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (action) {
      action();
    } else if (onNavigateSection && sectionId) {
      onNavigateSection(sectionId, e);
    }
  };

  const programLinks = [
    { label: 'JEE (Main + Advanced)', action: () => onOpenCoursePage?.('jee-adv') },
    { label: 'NEET-UG (Pre-Medical)', action: () => onOpenCoursePage?.('neet-ug') },
    { label: 'JEE (Main) Batch', action: () => onOpenCoursePage?.('jee-main') },
    { label: 'Foundation (Class 9 & 10)', action: () => onOpenCoursePage?.('pncf') },
    { label: 'Dropper & AITS Test Series', action: onOpenTestSeries },
    { label: 'Courses & Fee Structure', sectionId: 'courses-fee' }
  ];

  const portalLinks = [
    { label: 'Apply for Admission (2026–27)', action: onOpenAdmission },
    { label: 'RSAT Scholarship Exam', action: onOpenRSAT },
    { label: 'RANKEX Talent Exam', action: onOpenRankX },
    { label: 'Online Fee Portal', action: onOpenCashfreePortal },
    { label: 'Student Login Portal', action: onOpenLogin }
  ];

  const linkClass =
    'text-sm text-slate-400 hover:text-white transition-colors text-left py-1 inline-flex items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow rounded cursor-pointer';

  return (
    <footer className="bg-[#060E20] text-slate-300 border-t border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Summary */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white px-3 py-2 rounded-xl inline-flex flex-col items-stretch shadow-sm">
              <img
                src="/assets/web/header-logo.png"
                alt="RankersPath"
                width="168"
                height="25"
                loading="lazy"
                className="h-7 w-auto object-contain"
              />
              <span className="block h-[2.5px] w-full bg-[#E11D24] rounded-full mt-1" aria-hidden="true" />
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Dedicated NEET (Medical), IIT-JEE &amp; Foundation coaching led by senior Kota faculty in Indore.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <a
                href={`https://wa.me/${whatsappNum}?text=${encodeURIComponent(
                  'Hello RankersPath Team, I want to enquire about admissions.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Message RankersPath on WhatsApp"
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-[#25D366] text-slate-300 hover:text-white border border-white/10 transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href={`tel:+91${primaryDigits}`}
                aria-label={`Call helpline +91 ${primaryDigits}`}
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-brand-yellow text-slate-300 hover:text-brand-navy border border-white/10 transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
              </a>

              <a
                href="https://instagram.com/rankers.path"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="RankersPath on Instagram"
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-pink-600 text-slate-300 hover:text-white border border-white/10 transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>

              <a
                href={`mailto:${campusEmail}`}
                aria-label={`Email ${campusEmail}`}
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/10 transition-colors flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Academic Programs */}
          <nav aria-label="Academic Programs" className="lg:col-span-3 space-y-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Programs</h2>
            <ul className="space-y-1.5">
              {programLinks.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={(e) => handleAction(item.action, item.sectionId, e)}
                    className={linkClass}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Admissions & Portals */}
          <nav aria-label="Admissions and Portals" className="lg:col-span-2 space-y-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Portals</h2>
            <ul className="space-y-1.5">
              {portalLinks.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    onClick={(e) => handleAction(item.action, null, e)}
                    className={linkClass}
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Campus Contact */}
          <div className="lg:col-span-3 space-y-3.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">Campus</h2>
            <address className="not-italic space-y-2.5 text-sm text-slate-400">
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-brand-yellow shrink-0 mt-1" aria-hidden="true" />
                <span className="leading-relaxed">{campusAddress}</span>
              </div>

              <div className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-brand-yellow shrink-0" aria-hidden="true" />
                <div className="flex flex-wrap items-center gap-x-2">
                  <a
                    href={`tel:+91${primaryDigits}`}
                    className="hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow rounded"
                  >
                    +91 {helplinePrimary}
                  </a>
                  <span aria-hidden="true" className="text-slate-600">/</span>
                  <a
                    href={`tel:+91${secondaryDigits}`}
                    className="hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow rounded"
                  >
                    +91 {helplineSecondary}
                  </a>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-brand-yellow shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${campusEmail}`}
                  className="hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-yellow rounded"
                >
                  {campusEmail}
                </a>
              </div>

              <div className="flex items-center gap-2.5 text-xs text-slate-400">
                <Clock className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                <span>Mon–Sun, 8:00 AM – 8:30 PM</span>
              </div>
            </address>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Utility Bar */}
      <div className="border-t border-slate-800/80 bg-[#040A18]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p className="text-center sm:text-left">
            &copy; {currentYear} RankersPath Educational Pvt. Ltd. All rights reserved.
          </p>

          <nav aria-label="Institutional and Legal" className="flex items-center flex-wrap justify-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={(e) => handleAction(onOpenAbout, null, e)}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={(e) => handleAction(onOpenTeam, null, e)}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Faculty
            </button>
            <button
              type="button"
              onClick={(e) => handleAction(onOpenRefundPolicy, null, e)}
              className="hover:text-slate-200 transition-colors cursor-pointer"
            >
              Refund Policy
            </button>
            <a
              href={import.meta.env.VITE_ADMIN_PORTAL_URL || 'http://localhost:5174'}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-slate-200 transition-colors inline-flex items-center gap-1"
            >
              <span>Admin ERP</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
