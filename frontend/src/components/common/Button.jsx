const LOOK = {
  primary: 'bg-ink text-ground hover:not-disabled:bg-wax',
  quiet: 'bg-well text-ink hover:not-disabled:bg-ink hover:not-disabled:text-ground',
};

export const buttonClass = (variant = 'primary') =>
  `button inline-flex items-center justify-center min-h-11 px-5 rounded font-semibold disabled:opacity-60 ${LOOK[variant]}`;

export default function Button({ variant, className = '', ...props }) {
  return <button type="button" className={`${buttonClass(variant)} ${className}`} {...props} />;
}
