import { STAGES } from '../../utils/constants';

// Little progress strip showing which production stage an order is in (feature 3).
export default function StageTracker({ stage }) {
  const current = STAGES.indexOf(stage);
  return (
    <div className="tracker" aria-label={`Current stage: ${stage}`}>
      {STAGES.map((s, i) => (
        <div key={s} className={`step ${i < current ? 'done' : ''} ${i === current ? 'current' : ''}`}>
          <div className="dot" />
          {s}
        </div>
      ))}
    </div>
  );
}
