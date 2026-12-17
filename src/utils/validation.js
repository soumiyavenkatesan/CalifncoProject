// Form validation helpers for Registration, Login, and Forgot Password screens.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateFullName(fullName) {
  const trimmed = (fullName || '').trim();
  if (!trimmed) {
    return 'Full name is required.';
  }
  if (trimmed.length < 2) {
    return 'Full name must be at least 2 characters.';
  }
  return '';
}

export function validateEmail(email) {
  const trimmed = (email || '').trim();
  if (!trimmed) {
    return 'Email address is required.';
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validatePhone(phone) {
  const trimmed = (phone || '').trim();
  if (!trimmed) {
    return 'Phone number is required.';
  }
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length < 10 || digitsOnly.length > 15) {
    return 'Please enter a valid phone number (10 to 15 digits).';
  }
  return '';
}

export function validatePassword(password) {
  if (!password) {
    return 'Password is required.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return '';
}

export function validateRequiredText(value, fieldLabel, minLength = 2) {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    return `${fieldLabel} is required.`;
  }
  if (trimmed.length < minLength) {
    return `${fieldLabel} must be at least ${minLength} characters.`;
  }
  return '';
}

export function validatePostalCode(postalCode) {
  const trimmed = (postalCode || '').trim();
  if (!trimmed) {
    return 'PIN / Postal code is required.';
  }
  if (!/^[A-Za-z0-9\s-]{5,10}$/.test(trimmed)) {
    return 'Please enter a valid PIN / Postal code.';
  }
  return '';
}

/**
 * Validates a YYYY-MM-DD service date and blocks any past dates.
 */
export function validateFutureOrTodayDate(dateString) {
  const trimmed = (dateString || '').trim();
  if (!trimmed) {
    return 'Preferred service date is required.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return 'Use YYYY-MM-DD format (e.g., 2026-12-20).';
  }

  const [y, m, d] = trimmed.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  if (
    parsed.getFullYear() !== y ||
    parsed.getMonth() !== m - 1 ||
    parsed.getDate() !== d
  ) {
    return 'Please enter a valid calendar date.';
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);

  if (parsed.getTime() < today.getTime()) {
    return 'Past dates cannot be selected. Please choose today or a future date.';
  }

  return '';
}
