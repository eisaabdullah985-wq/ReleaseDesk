import { useState } from 'react';
import { EyeIcon, EyeOffIcon } from './Icons.jsx';

export function PasswordInput({
  value,
  onChange,
  placeholder,
  autoComplete,
  minLength,
  required = true,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        required={required}
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-10 pl-3 text-sm font-normal text-slate-900 focus:border-indigo-600 focus:outline-2 focus:outline-indigo-600/20"
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition-colors hover:text-slate-700"
      >
        {visible ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
      </button>
    </div>
  );
}
