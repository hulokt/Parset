export const MIN_PASSWORD_LENGTH = 6;

export function validateNewPassword(password) {
  const trimmed = (password || '').trim();
  if (!trimmed) {
    return { valid: false, message: 'Password is required.' };
  }
  if (trimmed.length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
    };
  }
  return { valid: true, message: '' };
}

export function validatePasswordAndConfirm(password, confirmPassword) {
  const base = validateNewPassword(password);
  if (!base.valid) return base;

  if ((confirmPassword || '') !== (password || '')) {
    return {
      valid: false,
      message: 'Passwords do not match. Please re-enter them.',
    };
  }

  return { valid: true, message: '' };
}

export function validatePasswordChange(currentPassword, newPassword, confirmPassword) {
  const base = validateNewPassword(newPassword);
  if (!base.valid) return base;

  if (!currentPassword) {
    return {
      valid: false,
      message: 'Current password is required.',
    };
  }

  if ((newPassword || '') === (currentPassword || '')) {
    return {
      valid: false,
      message: 'New password must be different from your current password.',
    };
  }

  if ((confirmPassword || '') !== (newPassword || '')) {
    return {
      valid: false,
      message: 'New password and confirmation do not match.',
    };
  }

  return { valid: true, message: '' };
}

