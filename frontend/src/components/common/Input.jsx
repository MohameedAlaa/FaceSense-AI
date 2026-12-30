export default function Input({ label, hint, ...props }) {
  return (
    <label className="grid gap-1.5 font-semibold">
      {label}
      <input className="min-h-11 rounded bg-ground px-3 font-normal outline-offset-0 ring-1 ring-soft" {...props} />
      {hint && <span className="text-sm font-normal text-soft">{hint}</span>}
    </label>
  );
}
