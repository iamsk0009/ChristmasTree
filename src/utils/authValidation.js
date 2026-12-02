const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateEmail(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed) return 'Email address is required.';
  if (!EMAIL_REGEX.test(trimmed)) return 'Please enter a valid email address.';
  return '';
}

export function validateLoginPassword(password) {
  const value = String(password || '');
  if (!value) return 'Password is required.';
  if (value.length < 6) return 'Password must be at least 6 characters.';
  return '';
}

export function validateFullName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed) return 'Full name is required.';
  if (trimmed.length < 2) return 'Full name must be at least 2 characters.';
  return '';
}

export function validateSignupPassword(password) {
  const value = String(password || '');
  if (!value) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Include at least one letter and one number.';
  }
  return '';
}

export function validateConfirmPassword(password, confirmPassword) {
  const confirm = String(confirmPassword || '');
  if (!confirm) return 'Please confirm your password.';
  if (confirm !== String(password || '')) return 'Passwords do not match.';
  return '';
}
