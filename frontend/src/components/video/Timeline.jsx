import { useState } from 'react';
import { EMOTIONS, TONES, headline, percent } from '../../lib/emotions';
import { clock, mainFace } from '../../lib/video';

function describe(moment, at) {
  const face = mainFace(moment);
  if (face) return `${at}, ${headline(face)}, ${percent(face.confidence)}`;
  return `${at}, ${!moment ? 'not read yet' : moment.failed ? 'could not be read' : 'no face'}`;
}

/** One row per expression, one column per moment; the stronger the score, the brighter the cell. */
export default function Timeline({ times, moments, selected, duration, onSelect }) {
  const [hovered, setHovered] = useState(null);
  const count = times.length;
  const shown = hovered ?? selected;

  return (
    <section className="stage p-4 sm:p-5" aria-label="Expressions over time">
      <p className="mb-3 font-semibold tabular-nums first-letter:uppercase">{describe(moments[shown], clock(times[shown], duration))}</p>
      <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 text-sm">
        <div className="grid grid-rows-7 gap-0.5" aria-hidden="true">
          {EMOTIONS.map((name) => <span key={name} className="content-center capitalize">{name}</span>)}
        </div>
        <div
          className="moments relative"
          style={{ '--count': count, '--at': selected }}
          onPointerMove={(event) => {
            const { left, width } = event.currentTarget.getBoundingClientRect();
            setHovered(Math.max(0, Math.min(count - 1, Math.floor(((event.clientX - left) / width) * count))));
          }}
          onPointerLeave={() => setHovered(null)}
        >
          <div className="grid h-52 grid-flow-col grid-rows-7 gap-0.5" style={{ gridAutoColumns: 'minmax(0, 1fr)' }} aria-hidden="true">
            {times.map((time, index) => {
              const face = mainFace(moments[index]);
              return EMOTIONS.map((name) => (
                <i
                  key={`${time}-${name}`}
                  className="cell"
                  data-state={face ? 'read' : !moments[index] ? 'waiting' : moments[index].failed ? 'failed' : 'empty'}
                  style={face ? { '--tone': TONES[name], '--value': face.all_probabilities[name] } : undefined}
                />
              ));
            })}
          </div>
          <input
            type="range"
            min="0"
            max={count - 1}
            value={selected}
            aria-label="Moment"
            aria-valuetext={describe(moments[selected], clock(times[selected], duration))}
            onChange={(event) => onSelect(Number(event.target.value))}
          />
        </div>
        <div className="col-start-2 mt-2 flex justify-between tabular-nums" aria-hidden="true">
          <span>{clock(0, duration)}</span>
          <span>{clock(duration, duration)}</span>
        </div>
      </div>
    </section>
  );
}
