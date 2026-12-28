function requiredString(value, field, maxLength = 255) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    return `${field} must be a non-empty string of at most ${maxLength} characters`;
  }
  return null;
}

function validEmail(value) {
  return typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function finiteNumber(value, field, { minimum = 0, allowZero = true } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || (!allowZero && number === 0)) {
    return `${field} must be a valid number${allowZero ? '' : ' greater than zero'}`;
  }
  return null;
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validationError(message) {
  return Object.assign(new Error(message), { status: 400, code: 'VALIDATION_ERROR' });
}

module.exports = { requiredString, validEmail, finiteNumber, validDate, validationError };
