export function GlassArtPanel() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden bg-gradient-to-br from-[#e7f4fc] via-[#f2f9fd] to-[#e9f5ef]"
    >
      <div className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full bg-[#00adef]/24 blur-3xl" />
      <div className="absolute top-1/4 -right-24 h-[380px] w-[380px] rounded-full bg-[#018136]/16 blur-3xl" />
      <div className="absolute -bottom-28 left-1/3 h-[360px] w-[360px] rounded-full bg-[#ee008c]/12 blur-3xl" />
      <div className="absolute right-1/4 bottom-8 h-[240px] w-[240px] rounded-full bg-[#ffcd00]/16 blur-3xl" />

      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="liquid-ribbon-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.68" />
            <stop offset="48%" stopColor="#00adef" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.4" />
          </linearGradient>
          <linearGradient id="liquid-ribbon-green" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
            <stop offset="52%" stopColor="#018136" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#00adef" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        <path
          d="M-80 620 C 260 470, 560 720, 920 530 C 1180 390, 1340 460, 1520 370 L 1520 960 L -80 960 Z"
          fill="url(#liquid-ribbon-cyan)"
          stroke="#ffffff"
          strokeOpacity="0.7"
          strokeWidth="1.5"
        />
        <path
          d="M-60 220 C 240 340, 520 110, 860 240 C 1140 345, 1310 210, 1500 280 L 1500 -40 L -60 -40 Z"
          fill="url(#liquid-ribbon-green)"
          stroke="#ffffff"
          strokeOpacity="0.65"
          strokeWidth="1.5"
        />

        <circle
          cx="230"
          cy="275"
          r="92"
          fill="#ffffff"
          fillOpacity="0.24"
          stroke="#ffffff"
          strokeOpacity="0.72"
          strokeWidth="1.5"
        />
        <circle
          cx="1205"
          cy="610"
          r="116"
          fill="#ffffff"
          fillOpacity="0.22"
          stroke="#ffffff"
          strokeOpacity="0.68"
          strokeWidth="1.5"
        />
        <circle
          cx="1130"
          cy="220"
          r="54"
          fill="#ffffff"
          fillOpacity="0.28"
          stroke="#ffffff"
          strokeOpacity="0.75"
          strokeWidth="1.25"
        />
      </svg>
    </div>
  );
}
