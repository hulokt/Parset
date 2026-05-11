import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { routes } from '../app/routes';
import { TERMS_LAST_UPDATED, TERMS_SECTIONS } from '../legal/termsOfServiceContent';
import { LegalSections } from '../legal/LegalArticle';

const TermsPage = ({ onBack }) => {
  return (
    <div className="min-h-screen homepage-bg transition-colors duration-300">
      <div
        className="homepage-card shadow-sm border-b border-gray-200 dark:border-gray-700"
        style={{ position: 'sticky', top: 0, zIndex: 10 }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBack}
            className="p-2 homepage-card hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors border border-transparent hover:border-[color:var(--line)]"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5 homepage-text-primary" strokeWidth={1.5} />
          </button>
          <div className="flex items-center gap-2" style={{ color: 'var(--ink)' }}>
            <FileText className="w-5 h-5 shrink-0" strokeWidth={1.5} style={{ color: 'var(--accent)' }} />
            <span className="text-lg font-medium" style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}>
              Terms of Service
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <div className="max-w-none">
          <div className="mb-10">
            <h1
              className="text-4xl mb-2 homepage-text-primary"
              style={{ fontFamily: 'var(--font-display)', fontWeight: 300, letterSpacing: '-0.02em' }}
            >
              Terms of Service
            </h1>
            <p className="homepage-text-muted text-sm">Last updated: {TERMS_LAST_UPDATED}</p>
            <p className="homepage-text-secondary text-[15px] mt-4 leading-relaxed">
              Our{' '}
              <Link to={routes.privacyPolicy} className="text-[color:var(--accent)] underline underline-offset-2">
                Privacy Policy
              </Link>{' '}
              describes how we collect and use information.
            </p>
          </div>

          <LegalSections sections={TERMS_SECTIONS} />
        </div>
      </div>
    </div>
  );
};

export default TermsPage;
