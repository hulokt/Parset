import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from "react-router-dom";

const CallToAction = () => {
  const navigate = useNavigate();
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });

  const handleStartFree = () => navigate("/signup");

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

  // Mouse parallax effect
  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left - rect.width / 2) / 25;
    const y = (e.clientY - rect.top - rect.height / 2) / 25;
    setMousePosition({ x, y });
  };

  return (
    <section 
      ref={sectionRef}
      className="py-32 px-6 relative overflow-hidden bg-white"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setMousePosition({ x: 0, y: 0 })}
    >
      {/* Animated Background */}
      <div className="absolute inset-0">
        {/* Gradient orbs */}
        <div 
          className="absolute top-1/4 left-1/4 w-[600px] h-[600px] rounded-full opacity-40 blur-3xl transition-transform duration-300"
          style={{
            background: 'radial-gradient(circle, rgba(59, 130, 246, 0.18) 0%, transparent 70%)',
            transform: `translate(${mousePosition.x * 2}px, ${mousePosition.y * 2}px)`
          }}
        />
        <div 
          className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] rounded-full opacity-40 blur-3xl transition-transform duration-300"
          style={{
            background: 'radial-gradient(circle, rgba(99, 102, 241, 0.16) 0%, transparent 70%)',
            transform: `translate(${-mousePosition.x * 2}px, ${-mousePosition.y * 2}px)`
          }}
        />
        
        {/* Floating particles */}
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute w-1 h-1 bg-blue-400/40 rounded-full"
            style={{
              left: `${10 + (i * 4.5)}%`,
              top: `${20 + Math.sin(i) * 30}%`,
              animation: `float-particle ${3 + (i % 3)}s ease-in-out infinite`,
              animationDelay: `${i * 0.2}s`
            }}
          />
        ))}
      </div>

      <div className="max-w-5xl mx-auto relative z-10">
        {/* Main CTA Card */}
        <div 
          className={`relative rounded-[2.5rem] overflow-hidden transition-all duration-1000 ${
            isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-20'
          }`}
          style={{
            transform: `perspective(1000px) rotateX(${-mousePosition.y * 0.5}deg) rotateY(${mousePosition.x * 0.5}deg) translateY(${isVisible ? 0 : 20}px)`,
            transition: 'transform 0.3s ease-out, opacity 1s ease-out'
          }}
        >
          {/* Gradient border effect */}
          <div className="absolute inset-0 rounded-[2.5rem] p-[1px] bg-gradient-to-br from-blue-200 via-indigo-200 to-purple-200">
            <div className="absolute inset-[1px] rounded-[2.4rem] bg-white/90 backdrop-blur-xl border border-slate-200/70" />
          </div>

          {/* Content */}
          <div className="relative z-10 px-8 py-16 sm:px-16 sm:py-20 text-center">
            {/* Animated badge */}
            <div 
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full bg-slate-900/5 border border-slate-200 mb-8 transition-all duration-700 delay-200 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="text-sm font-medium text-slate-600">Join 1,000+ students improving their scores</span>
            </div>

            {/* Heading with gradient */}
            <h2 
              className={`text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-black mb-6 leading-tight transition-all duration-700 delay-300 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
            >
              <span className="text-slate-900">Start Your</span>
              <br />
              <span className="bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
                SAT Journey
              </span>
              <br />
              <span className="text-slate-900">Today</span>
            </h2>
            
            {/* Subtitle */}
            <p 
              className={`text-lg sm:text-xl text-slate-600 mb-12 max-w-2xl mx-auto leading-relaxed transition-all duration-700 delay-400 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
            >
              Track your mistakes, analyze your weaknesses, and watch your score soar. 
              It's completely free, forever.
            </p>
            
            {/* CTA Button */}
            <div 
              className={`transition-all duration-700 delay-500 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
            >
              <button
                onClick={handleStartFree}
                className="group relative inline-flex items-center justify-center gap-3 h-14 px-10 rounded-full font-semibold text-base transition-all duration-300 hover:scale-105 overflow-hidden bg-slate-900 text-white shadow-[0_18px_40px_-28px_rgba(15,23,42,0.6)]"
              >
                <span className="relative z-10 text-white">Get Started Free</span>
                <svg className="relative z-10 w-5 h-5 text-white group-hover:translate-x-1 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </button>
            </div>

            {/* Trust indicators */}
            <div 
              className={`flex flex-wrap justify-center gap-8 mt-12 transition-all duration-700 delay-600 ${
                isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
              }`}
            >
              {[
                { icon: '✓', text: 'No credit card required' },
                { icon: '✓', text: '100% free forever' },
                { icon: '✓', text: 'Start in 30 seconds' }
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-2 text-slate-500">
                  <span className="w-5 h-5 rounded-full bg-green-500/15 text-green-600 flex items-center justify-center text-xs">
                    {item.icon}
                  </span>
                  <span className="text-sm">{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Floating stats around the card */}
        <div 
          className={`absolute -left-4 top-1/4 hidden lg:block transition-all duration-700 delay-700 ${
            isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'
          }`}
          style={{ transform: `translate(${mousePosition.x * -1.5}px, ${mousePosition.y * -1.5}px)` }}
        >
          <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200 shadow-lg">
            <div className="text-3xl font-bold text-slate-900">+150</div>
            <div className="text-sm text-slate-500">Avg. Score Boost</div>
          </div>
        </div>

        <div 
          className={`absolute -right-4 top-1/3 hidden lg:block transition-all duration-700 delay-800 ${
            isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 translate-x-8'
          }`}
          style={{ transform: `translate(${mousePosition.x * 1.5}px, ${mousePosition.y * 1.5}px)` }}
        >
          <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200 shadow-lg">
            <div className="text-3xl font-bold text-slate-900">95%</div>
            <div className="text-sm text-slate-500">Success Rate</div>
          </div>
        </div>

        <div 
          className={`absolute -left-8 bottom-1/4 hidden lg:block transition-all duration-700 delay-900 ${
            isVisible ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-8'
          }`}
          style={{ transform: `translate(${mousePosition.x * -2}px, ${mousePosition.y * -2}px)` }}
        >
          <div className="bg-white/80 backdrop-blur-md rounded-2xl p-4 border border-slate-200 shadow-lg">
            <div className="text-3xl font-bold text-slate-900">1K+</div>
            <div className="text-sm text-slate-500">Happy Students</div>
          </div>
        </div>
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes float-particle {
          0%, 100% { transform: translateY(0) translateX(0); opacity: 0.4; }
          50% { transform: translateY(-20px) translateX(10px); opacity: 0.8; }
        }
      `}</style>
    </section>
  );
};

export default CallToAction;
