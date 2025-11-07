
import React from 'react';

const Spinner = ({ message }: { message: string }) => {
  return (
    <div className="absolute inset-0 bg-slate-800 bg-opacity-75 flex flex-col items-center justify-center z-50">
      <div className="w-16 h-16 border-4 border-t-4 border-slate-600 border-t-cyan-400 rounded-full animate-spin"></div>
      <p className="mt-4 text-lg text-slate-300">{message}</p>
    </div>
  );
};

export default Spinner;
