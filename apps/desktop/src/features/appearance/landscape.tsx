import { memo, useId } from "react";

import { themes, type Scheme, type Theme } from "./themes";

// One drawing for the wallpaper and its postcard. Keep the centre of the sky
// open for the greeting, with detail at the edges and below the waterline.
export const Landscape = memo(function Landscape({ theme, scheme }: { theme: Theme; scheme: Scheme }) {
  const id = useId();
  const { sky, horizon, far, middle, near, sun, surface } = themes[theme][scheme];
  const night = scheme === "dark";
  const sunset = theme === "dunes" || theme === "skyline";
  const x = sunset ? 148 : 465;
  const y = sunset ? 152 : 105;
  const r = night ? 23 : sunset ? 61 : 36;
  const gradient = (name: string) => `url(#${id}-${name})`;

  return (
    <svg aria-hidden className="block size-full" viewBox="0 0 600 340" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={`${id}-sky`} x2="0" y2=".72">
          <stop stopColor={sky} />
          <stop offset="1" stopColor={horizon} />
        </linearGradient>
        <linearGradient id={`${id}-water`} x2=".15" y2="1">
          <stop stopColor={far} />
          <stop offset="1" stopColor={middle} />
        </linearGradient>
        <linearGradient id={`${id}-haze`} x2="0" y2="1">
          <stop stopColor={horizon} stopOpacity="0" />
          <stop offset="1" stopColor={horizon} stopOpacity=".65" />
        </linearGradient>
        <path id={`${id}-pine`} d="M0 0 -7-1 -3-9 -6-8 -2-19 -4-18 0-33 4-18 2-19 6-8 3-9 7-1Z" />
      </defs>
      <rect width="600" height="340" fill={gradient("sky")} />
      {theme !== "classic" && <>
        {(night || theme === "aurora") && (
          <g fill="#fff">
            {Array.from({ length: 76 }, (_, i) => (
              <circle key={i} cx={(i * 193) % 600} cy={(i * i * 19) % 193} r={i % 7 === 0 ? 1.4 : 0.7} opacity={0.3 + i % 5 * 0.14} />
            ))}
            <path d="M86 43l1 5 5 1-5 1-1 5-1-5-5-1 5-1zM351 80l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" />
          </g>
        )}
        {theme !== "aurora" && <>
          <circle cx={x} cy={y} r={r * 1.65} fill={sun} opacity=".09" />
          <circle cx={x} cy={y} r={r * 1.26} fill={sun} opacity=".15" />
          <circle cx={x} cy={y} r={r} fill={sun} />
        </>}
        {!night && !sunset && theme !== "aurora" && theme !== "blossom" && (
          <path fill={near} d="M144 99q8-2 12 3 3-7 14-9-10 5-13 13-6-6-13-7m34-15q5-1 8 2 2-5 9-5-6 2-8 8-5-4-9-5m-6 24q5 0 7 2 2-4 7-4l-7 7z" />
        )}
      </>}

      {theme === "alpine" && <>
        <path fill={far} d="M0 126l41 23 25-13 55 42 21-1 44 31 37-15 17 7 104-64 50 42 26-11 38 24 72-66 16 6 54-39v152H0Z" />
        <path fill={gradient("haze")} d="M0 149l187 59 61-6 96-66 108 60 148-91v143H0Z" />
        <path fill={middle} d="M0 149l40 23 69-61 16 12 10 1 98 82 48 13 54 15 74-33 43 2 78-64 22 17 48-23v119H0Z" />
        <path fill={far} d="M109 111l16 12 10 1 98 82 52 15-97-23-50-39 5 16-23-21zM530 139l22 17 48-23v54l-36 11z" />
        <path fill={night ? far : "#fff9ec"} d="M65 150l44-39 16 12 10 1 48 40-43-22 8 11-27-15-6 11-7-21-19 20 4-11zM310 157l34-21 27 23-25-12-9 6 2-7zM492 171l38-32 22 17-17-6-3 9-8-7z" />
        <path fill={gradient("water")} d="M0 232h600v108H0z" />
        <path fill={horizon} opacity=".65" d="M113 234h371l-144 3zM265 243h185l-96 2zM58 254h197l-110 2zM264 270h173l-132 2zM193 296h149l-127 2z" />
        <path fill={near} d="M0 163q85 10 168 67l52 10H0zM600 175q-42 6-86 40l-100 23h186z" opacity=".8" />
        <path fill={near} d="M0 250Q100 275 249 340H0zM600 239Q488 273 371 340H600z" />
        <g fill={near}>
          {Array.from({ length: 54 }, (_, i) => {
            const t = i % 27;
            const right = i >= 27;
            const size = (1 + ((i * 17) % 11) / 5) * (1 - t / 33);
            return <use key={i} href={`#${id}-pine`} transform={`translate(${right ? 600 - t * 7 : t * 7} ${(right ? 249 : 261) + t * 3.1}) scale(${size})`} />;
          })}
        </g>
      </>}

      {theme === "coast" && <>
        <path fill={far} d="M0 140l43 5 20 21 41-4 28 29 62 8 68 19H0zM600 165l-48 18-21-2-36 15-57 5-51 17h213z" />
        <path fill={gradient("water")} d="M0 212h600v128H0z" />
        <path fill={horizon} opacity=".7" d="M10 214h560l-173 3zM427 222h91l-38 2zM140 230h161l-120 2zM364 248h209l-116 3zM215 279h164l-113 3zM390 300h100l-76 2z" />
        <path fill={middle} d="M0 118l53 14 12 34 22-4 63 18 17 39 42 10H0zM600 186l-48 10-11 26-40 7h99z" />
        <path fill={near} d="M0 164l48 14 18 56 48 15 20 25 43 14 52 52H0zM600 230l-40 8-8 20-30 7-16 29-34 7-42 39h170z" />
        <path fill={horizon} opacity=".4" d="M0 164l48 14 18 56-23-41L0 186zM66 234l48 15 20 25-34-20zM600 230l-40 8-8 20 19-14z" />
        <g transform="translate(137 47) scale(.8)">
          <path fill={sun} d="M424 178v61h-34q24-28 34-61m4 10q5 22 23 48h-23z" />
          <path fill={near} d="M387 242h70l-12 8h-50z" />
          <path fill={sky} d="M393 254h54l-48 3zM408 260h30l-11 3z" />
        </g>
      </>}

      {theme === "dunes" && <>
        <path fill={far} d="M0 202q52-29 142-20c173 18 189-87 458-14v172H0z" />
        <path fill={middle} d="M0 158c120-4 209 110 413 74L600 181v159H0z" />
        <path fill={near} opacity=".44" d="M0 158c120-4 209 110 413 74C127 266 167 181 0 158" />
        <path fill={far} d="M0 300c215 49 409-171 600-151v191H0z" />
        <path fill={near} opacity=".62" d="M600 149c-132-12-130 88-363 133 204-9 273-74 363-58z" />
        <path fill={middle} d="M0 221c208-4 293 114 600 23v96H0z" />
        <path fill={near} d="M0 221c143 9 178 98 372 119H0zM600 258c-127 10-146 62-262 82h262z" />
        <path fill="none" stroke={sun} opacity=".5" strokeWidth="2" d="M19 219q90 0 218 46M302 229q120-64 203-74" />
      </>}

      {theme === "blossom" && <>
        <path fill={far} d="M0 270q285-5 384-110h24q46 56 192 76v104H0z" />
        <path fill={night ? horizon : "#fff9ef"} d="M335 200q32-20 49-40h24q17 22 45 38l-36-14 3 9-21-12-12 11 1-9-25 16 5-10z" />
        <path fill={middle} d="M0 217q79-29 208 32t392-34v125H0z" opacity=".64" />
        <path fill={near} d="M0 249q116 12 227 91H0zM600 230q-41 5-106 53t-147 57h253zM0 56q67 90 186 74l-84 10 41 33Q59 132 0 112z" />
        {[[0,70,2],[50,120,1.3],[92,93,1.1],[154,127,.9],[20,179,1.6],[104,165,.65],[193,119,.5],[586,238,2],[524,272,1],[460,309,1.3],[58,309,2]].map(([cx, cy, s], i) => (
          <g key={i} transform={`translate(${cx} ${cy}) scale(${s})`}>
            <path fill={middle} d="M-50 13q-4-22 16-22-1-22 19-17 12-24 30-7 25-2 22 20 25 15 4 28 0 21-23 13-12 24-31 6-24 11-29-12z" />
            <path fill={horizon} opacity=".64" d="M-48 5q0-15 14-14-1-22 19-17 12-24 30-7 25-2 22 20-12-7-21 4-9-12-17 2-9 10-17 1-4 15-17 9z" />
            <circle r="4" cx="23" cy="8" fill={horizon} />
          </g>
        ))}
        <path fill={middle} d="M224 134q7-11 13-5-6 8-13 5M178 192q-10 4-10-7 11 2 10 7m293 36q5-13 14-8-2 7-14 8M196 214q9-2 12 5-11 2-12-5" />
      </>}

      {theme === "aurora" && <>
        <defs>
          <linearGradient id={`${id}-lights`} x1="0" x2=".15" y2="1">
            <stop stopColor="#956dfa" stopOpacity="0" />
            <stop offset=".62" stopColor="#61efff" stopOpacity=".4" />
            <stop offset="1" stopColor="#86ffc1" />
          </linearGradient>
        </defs>
        <path fill={gradient("lights")} d="M0 0h600v33C449 232 314 21 233 131S73 58 0 196z" />
        <path fill={gradient("lights")} opacity=".75" d="M0 0h600v179C518 45 392 246 230 114S62 62 0 108z" />
        <path fill={far} d="M0 126l95 73 32-19 63 42 46-14 40 20 57-43 28 20 63-45 87 54 89-58v184H0z" />
        <path fill={middle} d="M0 151l80 42 24-7 58 44 61 19 96-32 31 12 86-47 50 32 69-89 45 40v175H0z" />
        <path fill={near} d="M0 178l64 25 86 55-150 9zM600 140l-46 11-27 53-75 43 148 24z" />
        <path fill={gradient("water")} d="M0 257h600v83H0z" />
        <path fill={sun} opacity=".35" d="M66 257h490l-157 5-134 1zM112 275h244l-99 4zM333 290h151l-66 3z" />
        <path fill={near} d="M0 234l113 28-113 6zM0 275l103 12 148 53H0zM600 228l-115 36h115zM600 285l-71-2-180 57h251z" />
      </>}

      {theme === "orchard" && <>
        <path fill={far} d="M0 169q103 8 219 52t381-54v173H0z" />
        <path fill={middle} d="M0 240c171 54 325-113 600-17v117H0z" />
        <path fill={far} d="M0 190q167 16 357 150H0z" />
        <path fill={near} d="M0 248c157 7 211 41 287 92H0zM600 212q-104 0-369 128h369z" />
        <path fill={middle} d="M600 250q-119 12-309 90h309z" />
        <path fill={sun} d="M347 340q64-47 159-78-63 25-122 78zM0 286q115 0 206 54H0z" />
        <g fill={near}>
          {[[39,256,1.3],[65,259,1],[98,265,.75],[137,229,.66],[421,250,.5],[452,239,.8],[471,234,.6],[571,274,1.5]].map(([cx, cy, s], i) => (
            <path key={i} transform={`translate(${cx} ${cy}) scale(${s})`} d="M-2 0v-13q-19-4-4-71 6-25 12 0 15 67-4 71V0z" />
          ))}
        </g>
      </>}

      {theme === "skyline" && <>
        <path fill={far} d="M0 151h39v29h58v19h61v10h54v-35h36v-28h27v34h25v33h37v-41h39v14h31v-29h63v32h36v-56h39v74h55v133H0z" />
        <path fill={middle} d="M0 119h26v58h31v32h43v-16h28v48h32v-8h57v-27h20v-28h31v46h36v-25h46v29h51v-62h14v-26h12v-18h7l4-60 4 60h6v18h12v26h12v73h31v-45h43v-28h54v174H0z" />
        <path fill={near} d="M0 199h31v-36h45v82h20v-21h56v57h46v-20h40v40h43v-38h26v-23h45v44h54v-17h50v-31h38v20h17v-96h14v-20h42v76h33v124H0z" />
        <g fill={sun} opacity={night ? .95 : .65}>
          {[39,103,316,523].map((left, i) => (
            <g key={left} transform={`translate(${left} ${[171,235,253,169][i]})`}>
              {Array.from({ length: 32 }, (_, j) => (i + j * 7 + j * j) % 5 > 0 && (
                <rect key={j} width="4" height="6" x={j % 4 * 8} y={Math.floor(j / 4) * 11} />
              ))}
            </g>
          ))}
        </g>
      </>}

      {/* Classic has no wallpaper. Its postcard shows the original composer. */}
      {theme === "classic" && <>
        <rect x="88" y="106" width="424" height="146" rx="35" fill={far} />
        <rect x="88" y="98" width="424" height="146" rx="35" fill={surface} />
        <rect x="121" y="129" width="192" height="12" rx="6" fill={far} />
        <circle cx="137" cy="196" r="20" fill={far} />
        <circle cx="190" cy="196" r="20" fill={far} />
        <circle cx="464" cy="195" r="30" fill={sun} />
        <path fill="none" stroke="#262629" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" d="M464 209v-28m-11 11 11-11 11 11" />
      </>}
    </svg>
  );
});
