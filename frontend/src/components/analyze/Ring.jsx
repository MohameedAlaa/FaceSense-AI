const PATH = 'M71 3C40-8 4 10-3 46s14 60 50 61 62-22 58-60S78-3 44-1';

/** Places the hand-drawn mark over a face. `mirror` is for the selfie view, whose picture is flipped. */
export default function Ring({ box, width, height, on, mirror = false, as: Tag = 'button', children, ...props }) {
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
      }}
      {...props}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={PATH} />
      </svg>
      {children}
    </Tag>
  );
}
