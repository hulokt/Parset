import React from 'react';

/**
 * Newton's Cradle Loading Animation Component
 * @param {string} size - 'sm' | 'md' | 'lg' (default: 'md')
 * @param {string} text - Optional loading text to display below the animation
 * @param {string} className - Additional CSS classes for the container
 */
const NewtonsCradle = ({ size = 'md', text, className = '' }) => {
  const sizeClass = size === 'lg' ? 'newtons-cradle--lg' : size === 'sm' ? 'newtons-cradle--sm' : '';
  
  return (
    <div className={`flex flex-col items-center justify-center ${className}`}>
      <div className={`newtons-cradle ${sizeClass}`}>
        <div className="newtons-cradle__dot"></div>
        <div className="newtons-cradle__dot"></div>
        <div className="newtons-cradle__dot"></div>
        <div className="newtons-cradle__dot"></div>
      </div>
      {text && (
        <p className="mt-4 text-gray-600 dark:text-gray-400 text-center">{text}</p>
      )}
    </div>
  );
};

export default NewtonsCradle;
