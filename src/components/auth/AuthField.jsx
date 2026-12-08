import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

/**
 * Shared dark-emerald input field with optional left icon, password visibility
 * toggle, gold focus ring, and inline validation message.
 */
export default function AuthField({
  id,
  name,
  type = 'text',
  label,
  placeholder,
  value,
  onChange,
  onBlur,
  icon: Icon,
  error,
  autoComplete,
  disabled = false,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;

  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#C9B37E]/80">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        <input
          id={id}
          name={name}
          type={resolvedType}
          value={value}
          onChange={onChange}
          onBlur={onBlur}
          placeholder={placeholder}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          disabled={disabled}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`w-full rounded-xl border bg-[#0A221B]/85 py-3 text-base text-[#F7F3E9] placeholder-[#94ACA2]/75 transition-all duration-200 focus:outline-none sm:text-sm ${
            Icon ? 'pl-10' : 'pl-4'
          } ${isPassword ? 'pr-11' : 'pr-4'} ${
            error
              ? 'border-[#FB7185]/70 focus:border-[#FB7185] focus:ring-1 focus:ring-[#FB7185]/40'
              : 'border-[#D6AD43]/24 hover:border-[#D6AD43]/42 focus:border-[#D6AD43]/80 focus:ring-1 focus:ring-[#D6AD43]/35'
          }`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? `Hide ${label || 'password'}` : `Show ${label || 'password'}`}
            className="absolute right-3 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#9EB5AC] transition-colors hover:text-[#D6AD43] focus:outline-none focus:ring-1 focus:ring-[#D6AD43]/50"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="px-1 text-[11.5px] leading-snug text-[#FDA4AF]">
          {error}
        </p>
      )}
    </div>
  );
}
