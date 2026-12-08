type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
let errorSequence = 0;

function fieldMessage(input: Field): string {
  const validity = input.validity;
  if (validity.badInput || validity.typeMismatch) return 'Enter a valid number.';
  if (validity.valueMissing) return 'Enter a value.';
  if (input instanceof HTMLInputElement) {
    if (validity.rangeUnderflow) return `Enter ${input.min} or more.`;
    if (validity.rangeOverflow) return `Enter ${input.max} or less.`;
    if (validity.stepMismatch && input.step === '0.01') return 'Use no more than two decimal places.';
    if (validity.stepMismatch && input.step === '1') return 'Use a whole number.';
  }
  return input.validationMessage || 'Check this value.';
}

// Native constraints remain the source of truth. Updating errors never moves
// focus; only an explicit failed submission should move the user.
export function showFormFieldErrors(form: HTMLFormElement): boolean {
  let valid = true;
  form.querySelectorAll<Field>('input, select, textarea').forEach(input => {
    if (!input.willValidate) return;
    const invalid = !input.validity.valid;
    valid &&= !invalid;
    const container = input.closest<HTMLElement>('.field');
    const id = input.dataset.fieldErrorId;
    let message = id ? document.getElementById(id) : null;
    if (invalid && !message && container) {
      message = document.createElement('span');
      message.id = `financial-calc-field-error-${++errorSequence}`;
      message.className = 'field-error';
      message.dataset.fieldError = '';
      // It is read through aria-describedby, rather than repeated in the
      // surrounding label's accessible name.
      message.setAttribute('aria-hidden', 'true');
      input.dataset.fieldErrorId = message.id;
      container.append(message);
    }
    container?.classList.toggle('field--invalid', invalid);
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    if (message) {
      message.textContent = invalid ? fieldMessage(input) : '';
      message.hidden = !invalid;
      const describedBy = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
      if (invalid) describedBy.add(message.id);
      else describedBy.delete(message.id);
      if (describedBy.size) input.setAttribute('aria-describedby', [...describedBy].join(' '));
      else input.removeAttribute('aria-describedby');
    }
  });
  return valid;
}

export function focusFormError(form: HTMLFormElement, error: HTMLElement, fallbackForm?: HTMLFormElement) {
  if (error.hidden) return;
  const firstInvalid = (scope: HTMLFormElement) => Array.from(scope.querySelectorAll<Field>('input, select, textarea')).find(input => input.willValidate && !input.validity.valid);
  const destination = firstInvalid(form) || (fallbackForm && firstInvalid(fallbackForm)) || error;
  for (let ancestor: HTMLElement | null = destination.parentElement; ancestor; ancestor = ancestor.parentElement) {
    if (ancestor instanceof HTMLDetailsElement) ancestor.open = true;
  }
  if (destination === error) error.tabIndex = -1;
  destination.focus({ preventScroll: true });
  destination.scrollIntoView({ block: 'center', behavior: 'instant' });
}
