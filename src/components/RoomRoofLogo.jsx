export default function RoomRoofLogo({ className = '', style = {}, variant = 'purple' }) {
  const color = variant === 'light' ? '#ffffff' : '#381273'

  return (
    <svg
      className={`room-roof-logo ${className}`}
      style={{ display: 'block', ...style }}
      viewBox="0 0 120 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Chimney */}
      <path
        d="M74 18h7v13h-7z"
        fill={color}
      />
      {/* Roof Apex & Eaves */}
      <path
        d="M60 7L18 36.5l3.5 4.5L60 14l38.5 27 3.5-4.5L60 7z"
        fill={color}
      />
      {/* 4-Pane Window */}
      <rect x="53" y="24" width="5.5" height="5.5" rx="0.5" fill={color} />
      <rect x="61.5" y="24" width="5.5" height="5.5" rx="0.5" fill={color} />
      <rect x="53" y="31.5" width="5.5" height="5.5" rx="0.5" fill={color} />
      <rect x="61.5" y="31.5" width="5.5" height="5.5" rx="0.5" fill={color} />
      {/* Dynamic Swoosh Arc Underneath */}
      <path
        d="M14 50C38 37 82 37 106 50C84 41 36 41 14 50Z"
        fill={color}
      />
    </svg>
  )
}
