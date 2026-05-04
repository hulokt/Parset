import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';

// Custom SVG Icons - Meaningful and Premium
const QuestionLogIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
    {/* Open book/notebook with pages */}
    <path d="M2 6c0-1 .5-2 2-2 2.5 0 7 .5 8 2v14c-1-1.5-5.5-2-8-2-1.5 0-2-.5-2-1.5V6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
    <path d="M22 6c0-1-.5-2-2-2-2.5 0-7 .5-8 2v14c1-1.5 5.5-2 8-2 1.5 0 2-.5 2-1.5V6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
    {/* Pencil marking */}
    <path d="M6 10l2.5 2.5L11 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    {/* Lines on right page */}
    <path d="M14 10h4M14 13h3M14 16h2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
    {/* Capture dot */}
    <circle cx="19" cy="5" r="2" fill="currentColor" opacity="0.3"/>
  </svg>
);

const AnalyticsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
    <path d="M3 20h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M5 20v-8a1 1 0 011-1h2a1 1 0 011 1v8" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M10 20v-12a1 1 0 011-1h2a1 1 0 011 1v12" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M15 20V6a1 1 0 011-1h2a1 1 0 011 1v14" stroke="currentColor" strokeWidth="1.5"/>
    <circle cx="6" cy="8" r="1.5" fill="currentColor" opacity="0.5"/>
    <circle cx="11" cy="5" r="1.5" fill="currentColor" opacity="0.5"/>
    <circle cx="16" cy="3" r="1.5" fill="currentColor" opacity="0.5"/>
    <path d="M6 8l5-3 5-2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeDasharray="2 2" opacity="0.5"/>
  </svg>
);

const CalendarPlanIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
    <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M3 10h18" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <circle cx="8" cy="14" r="1.5" fill="currentColor"/>
    <circle cx="12" cy="14" r="1.5" fill="currentColor" opacity="0.5"/>
    <circle cx="16" cy="14" r="1.5" fill="currentColor" opacity="0.3"/>
    <path d="M8 17.5h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
  </svg>
);

const QuizBuilderIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
    <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
    <path d="M14 14h6v6h-6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeDasharray="3 2"/>
    <path d="M17 17l-3 3M17 20l-3-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.7"/>
    <circle cx="7" cy="7" r="1.5" fill="currentColor" opacity="0.5"/>
    <circle cx="17" cy="7" r="1.5" fill="currentColor" opacity="0.5"/>
    <circle cx="7" cy="17" r="1.5" fill="currentColor" opacity="0.5"/>
  </svg>
);

const AIBrainIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
    <ellipse cx="12" cy="12" rx="8" ry="9" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M12 3c-2 2-3 4-3 6s1 4 3 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M12 3c2 2 3 4 3 6s-1 4-3 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <ellipse cx="12" cy="9" rx="5" ry="2" stroke="currentColor" strokeWidth="1" opacity="0.4"/>
    <ellipse cx="12" cy="15" rx="5" ry="2" stroke="currentColor" strokeWidth="1" opacity="0.4"/>
    <circle cx="9" cy="10" r="1" fill="currentColor"/>
    <circle cx="15" cy="10" r="1" fill="currentColor"/>
    <circle cx="12" cy="14" r="1" fill="currentColor" opacity="0.6"/>
    <path d="M4 8l-2 1M4 16l-2-1M20 8l2 1M20 16l2-1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
  </svg>
);

const CommunityIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" className="w-8 h-8">
    <circle cx="12" cy="8" r="3" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M6 20c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
    <circle cx="5" cy="10" r="2" stroke="currentColor" strokeWidth="1.5" opacity="0.5"/>
    <path d="M3 18c0-1.7 0.9-3 2-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
    <circle cx="19" cy="10" r="2" stroke="currentColor" strokeWidth="1.5" opacity="0.5"/>
    <path d="M21 18c0-1.7-0.9-3-2-3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity="0.5"/>
    <path d="M9 5l3-2 3 2" stroke="currentColor" strokeWidth="1" strokeLinecap="round" opacity="0.3"/>
  </svg>
);

const PricingPage = ({ onBack }) => {
  const navigate = useNavigate();
  const features = [
    {
      icon: QuestionLogIcon,
      title: "Unlimited Question Logging",
      description: "Track all your mistakes with no limits. Log as many questions as you need to master the SAT.",
      features: [
        "Unlimited practice questions",
        "Full question details and explanations",
        "Image support for passages and questions",
        "CSV import/export functionality"
      ]
    },
    {
      icon: AnalyticsIcon,
      title: "Advanced Analytics",
      description: "Get deep insights into your performance with comprehensive analytics and progress tracking.",
      features: [
        "Performance breakdown by section",
        "Topic-wise analysis",
        "Progress tracking over time",
        "Weak area identification"
      ]
    },
    {
      icon: CalendarPlanIcon,
      title: "Study Calendar",
      description: "Plan your study sessions and schedule practice quizzes to stay on track with your goals.",
      features: [
        "Schedule practice quizzes",
        "Track study sessions",
        "Set study goals",
        "Calendar integration"
      ]
    },
    {
      icon: QuizBuilderIcon,
      title: "Custom Quiz Creation",
      description: "Generate personalized quizzes from your error log to target your specific weaknesses.",
      features: [
        "Create quizzes from your mistakes",
        "Filter by section, topic, or difficulty",
        "Resume incomplete quizzes",
        "Track quiz history"
      ]
    },
    {
      icon: AIBrainIcon,
      title: "AI-Powered Insights",
      description: "Receive intelligent recommendations based on your performance patterns and study habits.",
      features: [
        "Personalized study recommendations",
        "Performance predictions",
        "Pattern recognition",
        "Smart question suggestions"
      ]
    },
    {
      icon: CommunityIcon,
      title: "Community Support",
      description: "Join a community of students working towards their SAT goals and share your progress.",
      features: [
        "Access to community resources",
        "Share study strategies",
        "Learn from others' experiences",
        "Get support when you need it"
      ]
    }
  ];

  return (
    <div className="min-h-screen homepage-bg transition-colors duration-300">
      {/* Header */}
      <div className="homepage-card shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={onBack}
                className="p-2 rounded-lg homepage-card hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
              >
                <ArrowLeft className="w-6 h-6 homepage-text-primary" />
              </button>
              <div>
                <h1 className="text-2xl font-bold homepage-text-primary">Features</h1>
                <p className="homepage-text-secondary">Everything you need to succeed on the SAT</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center gap-3 px-8 py-4 rounded-full bg-gradient-to-r from-emerald-50 to-teal-50 dark:from-emerald-600/20 dark:to-teal-600/20 border border-emerald-200 dark:border-emerald-500/30 mb-6">
            <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6 text-emerald-600 dark:text-emerald-400">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.5"/>
              <path d="M8 12l3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <span className="text-gray-700 dark:text-gray-300 font-semibold">100% Free Forever</span>
          </div>
          <h2 className="text-4xl md:text-5xl font-bold homepage-text-primary mb-6">
            All Features,
            <span className="homepage-gradient-text"> Always Free</span>
          </h2>
          <p className="text-xl homepage-text-secondary max-w-3xl mx-auto">
            We believe quality SAT prep should be accessible to everyone. All our features are available at no cost, forever.
          </p>
        </div>

        {/* Features Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-16">
          {features.map((feature, index) => (
            <div
              key={index}
              className="relative homepage-card rounded-2xl p-8 shadow-lg border border-gray-200 dark:border-gray-700 transition-all duration-300 homepage-hover-glow"
            >
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4 bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white shadow-lg shadow-blue-500/25">
                  <feature.icon />
                </div>
                
                <h3 className="text-xl font-bold homepage-text-primary mb-3">
                  {feature.title}
                </h3>
                <p className="homepage-text-secondary mb-6">
                  {feature.description}
                </p>
              </div>

              <ul className="space-y-3">
                {feature.features.map((item, itemIndex) => (
                  <li key={itemIndex} className="flex items-start space-x-3">
                    <Check className="w-5 h-5 text-green-500 mt-0.5 flex-shrink-0" />
                    <span className="homepage-text-secondary text-sm">
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* CTA Section */}
        <div className="blue-gradient-bg rounded-3xl p-12 text-center text-white">
          <h3 className="text-3xl font-bold mb-4">Ready to start improving your SAT score?</h3>
          <p className="text-xl mb-8 opacity-90">
            Join thousands of students who are already achieving their target scores with Thinklytics.
          </p>
          <button
            onClick={() => navigate(routes.signup)}
            className="bg-white text-[var(--brand-60)] px-8 py-4 rounded-lg font-semibold hover:bg-gray-100 transition-colors duration-200"
          >
            Get Started Free
          </button>
        </div>
      </div>
    </div>
  );
};

export default PricingPage; 