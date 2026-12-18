import starIcon from '../assets/icons/star.svg';
import starEmptyIcon from '../assets/icons/star-input-empty.svg';
import starSmallIcon from '../assets/icons/star-small.svg';
import starSmallEmptyIcon from '../assets/icons/star-small-empty.svg';
import { RATING_LABELS } from '../../../shared/review-rules.js';

// Small stars that show a rating (M4c).
export function Stars({ rating }) {
  return (
    <span className="stars" role="img" aria-label={`${rating} จาก 5 ดาว`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <img
          key={n}
          src={n <= rating ? starSmallIcon : starSmallEmptyIcon}
          alt=""
          width="14"
          height="14"
        />
      ))}
    </span>
  );
}

// Big stars to pick a rating (M6). A radio group, so arrow keys work too.
export function StarInput({ value, onChange, describedBy, invalid }) {
  return (
    <div
      className="star-input"
      role="radiogroup"
      aria-labelledby="w-rating-label"
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <label key={n} className="star-choice">
          <input
            type="radio"
            name="rating"
            value={n}
            checked={value === n}
            onChange={() => onChange(n)}
            aria-label={`${n} ดาว ${RATING_LABELS[n]}`}
          />
          <img src={n <= value ? starIcon : starEmptyIcon} alt="" width="36" height="36" />
        </label>
      ))}
      <span className="star-label" aria-hidden="true">
        {RATING_LABELS[value] ?? ''}
      </span>
    </div>
  );
}
