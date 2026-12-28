import { useId } from "react";

interface FoulBallIllustrationProps {
  className?: string;
}

/**
 * Architectural ballpark foul-line diagram with a red-seamed baseball resting
 * just outside the first-base chalk line.
 */
export function FoulBallIllustration({ className }: FoulBallIllustrationProps) {
  const clipBaseId = useId();
  const ballClipId = `${clipBaseId}-ball`;

  return (
    <svg
      viewBox="0 0 420 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="一颗越过一垒界外线落在界外的红缝线棒球"
      className={className}
    >
      <defs>
        <clipPath id={ballClipId}>
          <circle cx="340" cy="228" r="27" />
        </clipPath>
      </defs>

      {/* Crisp outfield fair-territory grass sector (90° quadrant between 3B and 1B lines) */}
      <path
        d="M 108 248 L 28 69 A 196 196 0 0 1 287 168 Z"
        fill="#E5EFE7"
        stroke="#1D3557"
        strokeOpacity="0.11"
        strokeWidth="1"
      />

      {/* Authentic infield clay cutout arc (centered on pitcher's mound, sweeping behind 1B/2B/3B) */}
      <path
        d="M 108 248 L 54 126 A 96 96 0 0 1 233 193 Z"
        fill="#EFE8DC"
        stroke="#1D3557"
        strokeOpacity="0.1"
        strokeWidth="1"
      />

      {/* Infield inner grass diamond */}
      <path
        d="M 116 229 L 85 146 L 165 105 L 196 188 Z"
        fill="#DCE8DF"
        stroke="#1D3557"
        strokeOpacity="0.11"
        strokeWidth="1"
      />

      {/* Pitcher's mound & rubber */}
      <circle
        cx="140"
        cy="167"
        r="11"
        fill="#EFE8DC"
        stroke="#1D3557"
        strokeOpacity="0.12"
        strokeWidth="1"
      />
      <rect
        x="136"
        y="166"
        width="8"
        height="2.2"
        rx="1"
        fill="#FFFFFF"
        stroke="#1D3557"
        strokeOpacity="0.24"
        strokeWidth="0.75"
        transform="rotate(21 140 167)"
      />

      {/* Symmetric third-base & first-base foul lines ending cleanly at the outfield arc */}
      <g strokeLinecap="round">
        <line
          x1="108"
          y1="248"
          x2="28"
          y2="69"
          stroke="#1D3557"
          strokeOpacity="0.2"
          strokeWidth="5"
        />
        <line
          x1="108"
          y1="248"
          x2="287"
          y2="168"
          stroke="#1D3557"
          strokeOpacity="0.22"
          strokeWidth="5"
        />
        <line
          x1="108"
          y1="248"
          x2="28"
          y2="69"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <line
          x1="108"
          y1="248"
          x2="287"
          y2="168"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
      </g>

      {/* Bases (1B, 2B, 3B) */}
      <rect
        x="208"
        y="189"
        width="10"
        height="10"
        rx="1.5"
        fill="#FFFFFF"
        stroke="#1D3557"
        strokeOpacity="0.3"
        strokeWidth="1.25"
        transform="rotate(-24 213 194)"
      />
      <rect
        x="168"
        y="81"
        width="10"
        height="10"
        rx="1.5"
        fill="#FFFFFF"
        stroke="#1D3557"
        strokeOpacity="0.26"
        strokeWidth="1.25"
        transform="rotate(-24 173 86)"
      />
      <rect
        x="63"
        y="135"
        width="10"
        height="10"
        rx="1.5"
        fill="#FFFFFF"
        stroke="#1D3557"
        strokeOpacity="0.26"
        strokeWidth="1.25"
        transform="rotate(-24 68 140)"
      />

      {/* Home plate pentagon flush with both 90° foul lines */}
      <path
        d="M 0 0 L -7 -7 L -7 -13 L 7 -13 L 7 -7 Z"
        fill="#FFFFFF"
        stroke="#1D3557"
        strokeOpacity="0.36"
        strokeWidth="1.25"
        strokeLinejoin="round"
        transform="translate(108 248) rotate(21)"
      />

      {/* Batted ball arc crossing over the 1B chalk line into foul territory */}
      <path
        d="M 118 234 Q 200 142 272 220"
        stroke="#1D3557"
        strokeOpacity="0.32"
        strokeWidth="1.5"
        strokeDasharray="4 5"
        strokeLinecap="round"
      />
      {/* Short bounce into final rest */}
      <path
        d="M 272 220 Q 302 198 326 220"
        stroke="#1D3557"
        strokeOpacity="0.26"
        strokeWidth="1.5"
        strokeDasharray="3 5"
        strokeLinecap="round"
      />
      {/* First bounce point in foul territory */}
      <circle cx="272" cy="220" r="3" fill="#1D3557" fillOpacity="0.26" />
      <circle
        cx="272"
        cy="220"
        r="7"
        stroke="#1D3557"
        strokeOpacity="0.14"
        strokeWidth="1"
      />

      {/* Resting red-seamed baseball in foul territory */}
      <g>
        {/* Ground contact shadow */}
        <ellipse
          cx="343"
          cy="256"
          rx="22"
          ry="5.5"
          fill="#1D3557"
          fillOpacity="0.12"
        />

        {/* Leather sphere */}
        <circle
          cx="340"
          cy="228"
          r="27"
          fill="#FFFFFF"
          stroke="#1D3557"
          strokeWidth="2.25"
        />

        {/* Subtle matte underside crescent + PP Baseball red seams */}
        <g clipPath={`url(#${ballClipId})`}>
          <path
            d="M 312 238 A 28 28 0 0 0 365 212 A 30 30 0 0 1 312 238 Z"
            fill="#ECE9E2"
          />
          <g transform="rotate(-10 340 228)">
            <path
              d="M 325 204 C 334 218 334 238 325 252"
              stroke="#C81E1E"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
            <path
              d="M 355 204 C 346 218 346 238 355 252"
              stroke="#C81E1E"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          </g>
        </g>

        {/* Crisp outer rim on top of clipped seams */}
        <circle
          cx="340"
          cy="228"
          r="27"
          stroke="#1D3557"
          strokeWidth="2.25"
        />
      </g>
    </svg>
  );
}
