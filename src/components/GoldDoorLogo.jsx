export default function GoldDoorLogo({ className = '', style = {}, size = 48 }) {
  return (
    <svg
      className={`gold-door-logo ${className}`}
      style={{ display: 'block', width: size, height: size * 0.88, ...style }}
      viewBox="0 0 80 70"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Gable / Arch Top */}
      <path
        d="M40 8L18 22H62L40 8Z"
        fill="#d49a16"
      />
      {/* Left Double Pillars */}
      <rect x="20" y="24" width="4" height="38" rx="1.5" fill="#d49a16" />
      <rect x="27" y="24" width="4" height="38" rx="1.5" fill="#d49a16" />
      {/* Center Door Frame */}
      <rect
        x="34"
        y="24"
        width="12"
        height="38"
        rx="1.5"
        stroke="#d49a16"
        strokeWidth="2.5"
        fill="none"
      />
      {/* Door Knob */}
      <circle cx="43" cy="43" r="1.5" fill="#d49a16" />
      {/* Right Double Pillars */}
      <rect x="49" y="24" width="4" height="38" rx="1.5" fill="#d49a16" />
      <rect x="56" y="24" width="4" height="38" rx="1.5" fill="#d49a16" />
    </svg>
  )
}
