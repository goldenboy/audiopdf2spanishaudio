
import React from 'react';

export const MicIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3ZM10.5 5a1.5 1.5 0 0 1 3 0v6a1.5 1.5 0 0 1-3 0V5Z" />
    <path d="M12 16.5a4.5 4.5 0 0 0 4.5-4.5h-1.5a3 3 0 0 1-6 0H7.5a4.5 4.5 0 0 0 4.5 4.5Z" />
    <path d="M17 10h1.5a.5.5 0 0 1 0 1H17v1h1.5a.5.5 0 0 1 0 1H17v1h1.5a.5.5 0 0 1 0 1H17a4 4 0 0 1-4 4v2.5a.5.5 0 0 1-1 0V19a4 4 0 0 1-4-4h-1.5a.5.5 0 0 1 0-1H7v-1H5.5a.5.5 0 0 1 0-1H7v-1H5.5a.5.5 0 0 1 0-1H7a4 4 0 0 1 4-4v-1h1v1a4 4 0 0 1 4 4Z" />
  </svg>
);

export const StopIcon = ({ className }: { className?: string }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-1-12h2v8h-2z"/>
        <path fill="none" d="M0 0h24v24H0z"/>
        <path d="M9 9h6v6H9z"/>
    </svg>
);

export const SpeakerIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
  </svg>
);

export const PdfIcon = ({ className }: { className?: string }) => (
    <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" >
        <path d="M14 2H6c-1.1 0-1.99.9-1.99 2L4 20c0 1.1.89 2 1.99 2H18c1.1 0 2-.9 2-2V8l-6-6zM6 20V4h7v5h5v11H6z"/>
    </svg>
);

export const UploadIcon = ({ className }: { className?: string }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
    <path d="M9 16h6v-6h4l-8-8-8 8h4v6zm-4 2h14v2H5z" />
  </svg>
);
