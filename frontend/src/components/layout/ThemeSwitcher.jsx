import { useTheme } from '../../contexts/ThemeContext';

export default function ThemeSwitcher() {
  const { preference, setTheme } = useTheme();
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Theme">
      {['light', 'dark', 'system'].map((mode) => (
        <button
          key={mode}
          type="button"
          aria-pressed={preference === mode}
          onClick={() => setTheme(mode)}
          className="button min-h-11 rounded bg-well px-4 font-semibold capitalize hover:bg-ink hover:text-ground aria-pressed:bg-ink aria-pressed:text-ground"
        >
          {mode}
        </button>
      ))}
    </div>
  );
}
