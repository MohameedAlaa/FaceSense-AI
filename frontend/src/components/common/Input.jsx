export default function Input({ label, hint, ...props }) {
  return (
    <label className="grid gap-1.5 font-semibold">
      {label}
      <input className="min-h-12 rounded-lg border border-soft bg-ground px-3.5 font-normal outline-offset-0" {...props} />
      {hint && <span className="text-sm font-normal text-soft">{hint}</span>}
    </label>
  );
}
