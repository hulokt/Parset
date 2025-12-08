import React, { useState, useEffect, useRef } from 'react';

const MembershipSection = () => {
  const [activeFeature, setActiveFeature] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef(null);

  // Auto-cycle through features
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveFeature((prev) => (prev + 1) % features.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // Intersection Observer for scroll animation
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
        }
      },
      { threshold: 0.2 }
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  const features = [
    {
      id: 0,
      title: "Question Bank",
      subtitle: "Build Custom Quizzes",
      description: "Select questions and create your custom quiz with advanced filters. Filter by source, section, domain, question type, difficulty, and status.",
      image: "/features/question-bank.png",
      gradient: "from-blue-500 to-cyan-400",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <rect x="3" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5"/>
          <rect x="14" y="3" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5"/>
          <rect x="3" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5"/>
          <rect x="14" y="14" width="7" height="7" rx="1" stroke="currentColor" strokeWidth="1.5"/>
        </svg>
      )
    },
    {
      id: 1,
      title: "Log Mistakes",
      subtitle: "Capture Every Error",
      description: "Add new questions to your bank with rich passage text, images, and multiple choice answers. Track your wrong answers with detailed categorization.",
      image: "/features/log-mistakes.png",
      gradient: "from-violet-500 to-purple-400",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <path d="M12 3L4 7v10l8 4 8-4V7l-8-4z" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M12 7v10M4 7l8 4 8-4" stroke="currentColor" strokeWidth="1.5"/>
        </svg>
      )
    },
    {
      id: 2,
      title: "Quiz History",
      subtitle: "Track Your Progress",
      description: "Review your quiz results with detailed performance breakdowns. See overall score, correct/incorrect answers, time spent, and accuracy by domain.",
      image: "/features/quiz-history.png",
      gradient: "from-emerald-500 to-teal-400",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      )
    },
    {
      id: 3,
      title: "Analytics",
      subtitle: "Data-Driven Insights",
      description: "Visualize your performance with beautiful charts. Track questions logged, quizzes taken, average scores, study minutes, and identify weak areas.",
      image: "/anlyEx.png",
      gradient: "from-rose-500 to-pink-400",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <path d="M3 20h18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          <path d="M5 20v-8M9 20v-12M13 20v-6M17 20v-10M21 20v-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      )
    },
    {
      id: 4,
      title: "Calendar",
      subtitle: "Stay Organized",
      description: "Manage your study sessions and track your progress with an intuitive calendar. View activities, daily notes, and completed quizzes all in one place.",
      image: "/features/calendar.png",
      gradient: "from-amber-500 to-orange-400",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <rect x="3" y="5" width="18" height="16" rx="2" stroke="currentColor" strokeWidth="1.5"/>
          <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
        </svg>
      )
    },
    {
      id: 5,
      title: "My Rank",
      subtitle: "Level Up Your Skills",
      description: "Track your live stats with real-time calculations. See your level progress, questions added, quizzes completed, and compete on the leaderboard.",
      image: "/features/my-rank.png",
      gradient: "from-indigo-500 to-blue-400",
      icon: (
        <svg viewBox="0 0 24 24" fill="none" className="w-6 h-6">
          <path d="M12 2l3 6 6 1-4.5 4 1 6.5L12 17l-5.5 2.5 1-6.5L3 9l6-1 3-6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
        </svg>
      )
    }
  ];

  return (
    <section ref={sectionRef} className="py-24 px-6 relative overflow-hidden" id="features">
      {/* Ambient background glow */}
      <div className="absolute inset-0 pointer-events-none">
        <div 
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[1000px] rounded-full blur-3xl transition-all duration-1000 bg-gradient-to-r ${features[activeFeature].gradient} opacity-5`}
        />
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Header */}
        <div 
          className={`text-center mb-16 transition-all duration-1000 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
          }`}
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 mb-6">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400">100% Free Forever</span>
          </div>
          
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-gray-900 dark:text-white mb-6">
            Everything You Need,
            <br />
            <span className="bg-gradient-to-r from-blue-500 via-violet-500 to-purple-500 bg-clip-text text-transparent">
              Zero Cost
            </span>
          </h2>
          
          <p className="text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
            Premium features that other platforms charge hundreds for. We believe every student deserves access to the best tools.
          </p>
        </div>

        {/* Feature Tabs */}
        <div 
          className={`flex flex-wrap justify-center gap-2 mb-8 transition-all duration-1000 delay-200 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
          }`}
        >
          {features.map((feature, index) => (
            <button
              key={feature.id}
              onClick={() => setActiveFeature(index)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all duration-300 ${
                activeFeature === index 
                  ? `bg-gradient-to-r ${feature.gradient} text-white shadow-lg` 
                  : 'bg-white/50 dark:bg-white/5 text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-white/10'
              }`}
            >
              <div className={`w-5 h-5 ${activeFeature === index ? 'text-white' : ''}`}>
                {feature.icon}
              </div>
              <span className="font-medium text-sm">{feature.title}</span>
            </button>
          ))}
        </div>

        {/* Feature Showcase */}
        <div 
          className={`transition-all duration-1000 delay-300 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
          }`}
        >
          <div className="relative rounded-3xl overflow-hidden bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 shadow-2xl">
            {/* Browser Header */}
            <div className="flex items-center gap-2 px-4 py-3 bg-gray-100 dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-400"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-400"></div>
                <div className="w-3 h-3 rounded-full bg-green-400"></div>
              </div>
              <div className="flex-1 mx-4">
                <div className="h-7 bg-gray-200 dark:bg-gray-700 rounded-lg max-w-md mx-auto flex items-center px-3">
                  <svg className="w-3.5 h-3.5 text-gray-400 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span className="text-xs text-gray-500 dark:text-gray-400">thinklytics.org/{features[activeFeature].title.toLowerCase().replace(' ', '-')}</span>
                </div>
              </div>
              <div className={`px-3 py-1 rounded-full bg-gradient-to-r ${features[activeFeature].gradient} text-white text-xs font-medium`}>
                {features[activeFeature].title}
              </div>
            </div>

            {/* Screenshot Container */}
            <div className="relative aspect-[16/9] bg-gray-900 overflow-hidden">
              {features.map((feature, index) => (
                <div
                  key={feature.id}
                  className={`absolute inset-0 transition-all duration-700 ${
                    activeFeature === index 
                      ? 'opacity-100 scale-100' 
                      : 'opacity-0 scale-105'
                  }`}
                >
                  <img 
                    src={feature.image}
                    alt={`${feature.title} Screenshot`}
                    className="w-full h-full object-cover object-top"
                    onError={(e) => {
                      // Fallback gradient if image doesn't exist
                      e.target.style.display = 'none';
                      e.target.nextSibling.style.display = 'flex';
                    }}
                  />
                  {/* Fallback placeholder */}
                  <div 
                    className={`absolute inset-0 bg-gradient-to-br ${feature.gradient} hidden items-center justify-center`}
                    style={{ display: 'none' }}
                  >
                    <div className="text-center text-white">
                      <div className="w-20 h-20 mx-auto mb-4 bg-white/20 rounded-2xl flex items-center justify-center">
                        {feature.icon}
                      </div>
                      <h3 className="text-2xl font-bold mb-2">{feature.title}</h3>
                      <p className="text-white/80 max-w-md">{feature.subtitle}</p>
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Gradient overlay at bottom */}
              <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-gray-900/90 to-transparent pointer-events-none" />
            </div>

            {/* Feature Info Bar */}
            <div className="p-6 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${features[activeFeature].gradient} flex items-center justify-center text-white shadow-lg`}>
                    {features[activeFeature].icon}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                      {features[activeFeature].title}
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400">
                      {features[activeFeature].subtitle}
                    </p>
                  </div>
                </div>
                <p className="text-gray-600 dark:text-gray-300 md:max-w-md md:text-right">
                  {features[activeFeature].description}
                </p>
              </div>
            </div>
          </div>

          {/* Progress Dots */}
          <div className="flex justify-center gap-2 mt-6">
            {features.map((feature, index) => (
              <button
                key={index}
                onClick={() => setActiveFeature(index)}
                className={`h-2 rounded-full transition-all duration-500 ${
                  activeFeature === index 
                    ? `w-8 bg-gradient-to-r ${features[index].gradient}` 
                    : 'w-2 bg-gray-300 dark:bg-gray-700 hover:bg-gray-400 dark:hover:bg-gray-600'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Bottom Trust Pills */}
        <div 
          className={`mt-12 flex flex-wrap justify-center gap-4 transition-all duration-1000 delay-500 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
          }`}
        >
          {[
            { icon: "✓", text: "No Credit Card" },
            { icon: "✓", text: "No Trial Period" },
            { icon: "✓", text: "No Limits" },
            { icon: "✓", text: "No Ads" },
            { icon: "✓", text: "No Catch" }
          ].map((item, i) => (
            <div 
              key={i}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 cursor-default"
            >
              <span className="w-5 h-5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-xs flex items-center justify-center font-bold">
                {item.icon}
              </span>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{item.text}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default MembershipSection;
