import React, { useState } from 'react';
import { ArrowLeft, FileText, Lock } from 'lucide-react';

const tabBtn = (active) => ({
  borderBottom: '2px solid',
  borderBottomColor: active ? 'var(--ink)' : 'transparent',
  color: active ? 'var(--ink)' : 'var(--muted)',
  background: 'transparent',
  cursor: 'pointer',
  fontFamily: 'var(--font-ui)',
  fontWeight: 600,
  fontSize: '15px',
  padding: '24px 0 16px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '8px',
  transition: 'color 150ms ease, border-color 150ms ease',
});

const TermsPage = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState('terms');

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
              Legal
            </span>
          </div>
        </div>
      </div>

      <div
        className="border-b homepage-card"
        style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
      >
        <div className="max-w-4xl mx-auto px-4 sm:px-6 flex gap-8">
          <button type="button" style={tabBtn(activeTab === 'terms')} onClick={() => setActiveTab('terms')}>
            <FileText className="w-4 h-4" strokeWidth={1.75} aria-hidden />
            Terms of Service
          </button>
          <button type="button" style={tabBtn(activeTab === 'privacy')} onClick={() => setActiveTab('privacy')}>
            <Lock className="w-4 h-4" strokeWidth={1.75} aria-hidden />
            Privacy Policy
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        {activeTab === 'terms' ? <TermsContent /> : <PrivacyContent />}
      </div>
    </div>
  );
};

const TermsContent = () => (
  <div className="max-w-none">
    <div className="mb-10">
      <h1
        className="text-4xl mb-2 homepage-text-primary"
        style={{ fontFamily: 'var(--font-display)', fontWeight: 300, letterSpacing: '-0.02em' }}
      >
        Terms of Service
      </h1>
      <p className="homepage-text-muted text-sm">
        Last updated:{' '}
        {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
      </p>
    </div>

    <div className="space-y-10">
      <Section
        title="1. Acceptance of Terms"
        content="By accessing and using Thinklytics, you accept and agree to be bound by the terms and provision of this agreement. If you do not agree to abide by the above, please do not use this service."
      />
      <Section
        title="2. Description of Service"
        content="Thinklytics provides an AI-powered SAT preparation platform that helps students track their progress, analyze their performance, and practice with personalized quizzes. The service includes features such as question logging, analytics dashboards, and practice quiz generation."
      />
      <Section
        title="3. User Accounts"
        content="To access certain features, you must create an account. You are responsible for maintaining the confidentiality of your account and password. You agree to accept responsibility for all activities that occur under your account. You must immediately notify us of any unauthorized use of your account."
      />
      <Section
        title="4. User Conduct"
        content="You agree not to use the service to upload, post, or transmit any content that is unlawful, harmful, threatening, abusive, harassing, or otherwise objectionable. You will not attempt to gain unauthorized access to our systems or engage in any activity that disrupts or interferes with our service."
      />
      <Section
        title="5. Intellectual Property"
        content="All content included on this site, such as text, graphics, logos, images, and software, is the property of Thinklytics or its content suppliers and is protected by intellectual property laws. You may not reproduce, distribute, or create derivative works from our content without explicit permission."
      />
      <Section
        title="6. Free Service"
        content="Thinklytics is provided as a free service to all users. All features are available at no cost. We reserve the right to modify or discontinue the service at any time, but we are committed to keeping the core functionality free and accessible to all students."
      />
      <Section
        title="7. Disclaimer of Warranties"
        content="The service is provided 'as is' without any warranties, expressed or implied. We do not warrant that the service will be uninterrupted, error-free, or that results obtained from the service will be accurate or reliable. Thinklytics is a study tool and does not guarantee specific SAT score improvements."
      />
      <Section
        title="8. Limitation of Liability"
        content="Thinklytics shall not be liable for any indirect, incidental, special, consequential, or punitive damages resulting from your use of or inability to use the service. This includes, but is not limited to, damages for loss of profits, data, or other intangible losses."
      />
      <Section
        title="9. Termination"
        content="We reserve the right to terminate or suspend your account and access to the service at our sole discretion, without notice, for conduct that we believe violates these Terms of Service or is harmful to other users of the service, us, or third parties, or for any other reason."
      />
      <Section
        title="10. Changes to Terms"
        content="We reserve the right to modify these terms at any time. We will notify users of any material changes via email or through the service. Your continued use of the service after such modifications constitutes your acceptance of the updated terms."
      />
      <Section
        title="11. Contact Information"
        content="If you have any questions about these Terms of Service, please contact us at support@thinklytics.com"
      />
    </div>
  </div>
);

const PrivacyContent = () => (
  <div className="max-w-none">
    <div className="mb-10">
      <h1
        className="text-4xl mb-2 homepage-text-primary"
        style={{ fontFamily: 'var(--font-display)', fontWeight: 300, letterSpacing: '-0.02em' }}
      >
        Privacy Policy
      </h1>
      <p className="homepage-text-muted text-sm">
        Last updated:{' '}
        {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
      </p>
    </div>

    <div className="space-y-10">
      <Section
        title="1. Information We Collect"
        content="We collect information you provide directly to us, such as your name, email address, and account information. We also collect information about your use of the service, including questions you log, quiz results, and performance analytics. This data helps us provide personalized recommendations and improve our service."
      />
      <Section
        title="2. How We Use Your Information"
        content="We use your information to provide, maintain, and improve our service. This includes personalizing your experience, generating analytics and insights, creating custom quizzes based on your performance, communicating with you about the service, and protecting against unauthorized access or use of the service."
      />
      <Section
        title="3. Information Sharing"
        content="We do not sell your personal information to third parties. We may share your information with service providers who assist us in operating our platform, such as cloud hosting providers and analytics services. These providers are contractually obligated to protect your data and use it only for the purposes we specify."
      />
      <Section
        title="4. Data Security"
        content="We implement appropriate technical and organizational measures to protect your personal information against unauthorized access, alteration, disclosure, or destruction. This includes encryption of data in transit and at rest, regular security audits, and strict access controls. However, no method of transmission over the internet is 100% secure."
      />
      <Section
        title="5. Your Rights and Choices"
        content="You have the right to access, update, or delete your personal information at any time. You can manage your account settings, export your data, or request account deletion through your account settings or by contacting us. You can also opt out of marketing communications while continuing to use the service."
      />
      <Section
        title="6. Cookies and Tracking"
        content="We use cookies and similar tracking technologies to enhance your experience on our service. These help us remember your preferences, understand how you use the service, and improve our platform. You can control cookies through your browser settings, though some features may not function properly if cookies are disabled."
      />
      <Section
        title="7. Children's Privacy"
        content="Our service is intended for users who are at least 13 years old. We do not knowingly collect personal information from children under 13. If you are a parent or guardian and believe your child has provided us with personal information, please contact us so we can delete it."
      />
      <Section
        title="8. Third-Party Services"
        content="Our service may contain links to third-party websites or integrate with third-party services (such as Google authentication). We are not responsible for the privacy practices of these third parties. We encourage you to read their privacy policies before providing any information to them."
      />
      <Section
        title="9. Data Retention"
        content="We retain your personal information for as long as your account is active or as needed to provide you services. If you delete your account, we will delete your personal data within 30 days, except where we are required to retain it for legal or regulatory purposes."
      />
      <Section
        title="10. Changes to Privacy Policy"
        content="We may update this Privacy Policy from time to time. We will notify you of any material changes by posting the new Privacy Policy on this page and updating the 'Last updated' date. We encourage you to review this Privacy Policy periodically."
      />
      <Section
        title="11. Contact Us"
        content="If you have any questions about this Privacy Policy or our data practices, please contact us at privacy@thinklytics.com"
      />
    </div>
  </div>
);

const Section = ({ title, content }) => (
  <div>
    <h2
      className="text-xl sm:text-2xl mb-3 homepage-text-primary"
      style={{ fontFamily: 'var(--font-display)', fontWeight: 400 }}
    >
      {title}
    </h2>
    <p className="leading-relaxed homepage-text-secondary text-[15px]">{content}</p>
  </div>
);

export default TermsPage;
