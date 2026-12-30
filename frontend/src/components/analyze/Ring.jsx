const CORNERS = 'M0 22V0H22M78 0H100V22M100 78V100H78M22 100H0V78';

/** The detector's corners around a face. `mirror` is for the selfie view, whose picture is flipped. */
export default function Ring({ box, width, height, on, tone, mirror = false, as: Tag = 'button', children, ...props }) {
  const left = mirror ? width - box.x - box.w : box.x;
  return (
    <Tag
      className="mark"
      data-on={on}
      style={{
        left: `${(left / width) * 100}%`,
        top: `${(box.y / height) * 100}%`,
        width: `${(box.w / width) * 100}%`,
        height: `${(box.h / height) * 100}%`,
        '--tone': tone,
      }}
      {...props}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={CORNERS} />
      </svg>
      {children}
    </Tag>
  );
}
