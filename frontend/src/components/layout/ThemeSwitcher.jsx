import { useTheme } from '../../contexts/ThemeContext';
import { chipClass } from '../common/Button';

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
          className={chipClass}
        >
          {mode}
        </button>
      ))}
    </div>
  );
}
