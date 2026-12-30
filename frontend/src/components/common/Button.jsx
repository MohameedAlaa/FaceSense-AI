const LOOK = {
  primary: 'button-primary bg-accent text-on-accent',
  quiet: 'border border-edge bg-well/60 text-ink hover:not-disabled:border-accent hover:not-disabled:bg-well',
};

export const buttonClass = (variant = 'primary') =>
  `button inline-flex items-center justify-center min-h-11 px-5 rounded-lg font-semibold disabled:opacity-60 ${LOOK[variant]}`;

/** One of several choices, such as an expression or an input. */
export const chipClass =
  'button min-h-11 rounded-lg border border-edge bg-sheet/70 px-4 font-medium first-letter:uppercase hover:border-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-on-accent';

export default function Button({ variant, className = '', ...props }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
