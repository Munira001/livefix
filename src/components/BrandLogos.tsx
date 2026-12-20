import React from 'react';

export const LiveFixMark: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 20 20" fill="none" className={className} aria-hidden="true">
    <path d="M2 6V2H6M14 2H18V6M18 14V18H14M6 18H2V14" stroke="currentColor" strokeWidth="1.5" />
    <rect x="7" y="7" width="6" height="6" fill="#D4F22E" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

export const FireworksLogo: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-auto' }) => (
  <svg
    viewBox="0 0 41 20"
    fill="currentColor"
    role="img"
    aria-label="Fireworks AI"
    className={className}
  >
    <path d="M40.2511 19.3241L38.6912 15.5452C37.1798 15.7455 26.2387 16.7805 26.2387 16.7805C26.2387 16.7805 34.8316 9.67497 35.9227 8.8387L34.3627 5.05978L25.2252 14.1992C22.4066 17.0182 23.359 19.3254 27.3412 19.325L40.2511 19.3241Z" />
    <path d="M12.9099 19.325C16.8921 19.3254 17.8445 17.0182 15.0259 14.1992L5.88835 5.05978L4.32835 8.8387C5.41946 9.67497 14.0123 16.7805 14.0123 16.7805C14.0123 16.7805 3.07128 15.7455 1.5599 15.5452L0 19.3241L12.9099 19.325Z" />
    <path d="M22.8931 12.6335L27.8275 0.678162H23.7467C23.3537 2.15429 20.1255 12.6817 20.1255 12.6817C20.1255 12.6817 16.8585 2.0082 16.5044 0.678162H12.4237L17.3579 12.6335C18.8798 16.3212 21.3713 16.3212 22.8931 12.6335Z" />
  </svg>
);

export const GitHubLogo: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

export const ChromiumLogo: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" stroke="currentColor" strokeWidth="1.5" />
    <circle cx="12" cy="12" r="3.6" fill="currentColor" />
    <path d="M12 8.4H20.8M8.9 13.8L4.5 6.2M15.1 13.8L10.7 21.4" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

export const CursorArrow: React.FC<{ className?: string }> = ({ className = 'h-3.5 w-3.5' }) => (
  <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
    <path
      d="M2.5 1.5L13.5 7.2L8.2 8.6L6.4 13.8L2.5 1.5Z"
      fill="#0A0A0A"
      stroke="#FFFFFF"
      strokeWidth="1.1"
      strokeLinejoin="round"
    />
  </svg>
);
