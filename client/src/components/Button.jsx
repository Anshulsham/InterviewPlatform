import React from 'react';

/**
 * Premium Button Component - Pill-shaped, following the design system
 * All buttons are pill-shaped (rounded.pill = 50px)
 */

export const Button = ({ 
  children, 
  variant = 'primary', 
  size = 'md',
  className = '',
  ...props 
}) => {
  const variants = {
    primary: 'bg-brand-black text-brand-white hover:opacity-90',
    secondary: 'bg-brand-white text-brand-black border border-surface-hairline hover:bg-surface-soft',
    tertiary: 'text-brand-black hover:bg-surface-soft',
    magenta: 'bg-brand-magenta text-brand-white hover:opacity-90',
  };

  const sizes = {
    sm: 'px-md py-xs text-body-sm',
    md: 'px-lg py-xs text-button',
    lg: 'px-xl py-sm text-button',
  };

  return (
    <button
      className={`
        rounded-pill font-sans font-medium transition-all
        ${variants[variant]} 
        ${sizes[size]}
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
};

export const LinkButton = ({ 
  children, 
  className = '',
  ...props 
}) => (
  <button
    className={`
      text-link text-brand-black hover:text-brand-black/70 
      font-sans transition-colors rounded-full px-sm py-xs
      ${className}
    `}
    {...props}
  >
    {children}
  </button>
);

export const IconButton = ({ 
  children, 
  variant = 'light',
  className = '',
  ...props 
}) => {
  const variants = {
    light: 'bg-surface-soft text-brand-black hover:bg-surface-hairline',
    dark: 'bg-brand-white/20 text-brand-white hover:bg-brand-white/30',
  };

  return (
    <button
      className={`
        w-10 h-10 rounded-full flex items-center justify-center
        transition-colors ${variants[variant]} ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
};
