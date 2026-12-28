// Original vector scene. All gestures and mouth positions follow the MP3 clock.
// The two actors face each other. Joint coordinates are local to each actor.
const wheel = x => `<g transform="translate(${x} 393)">
  <circle r="45" fill="#192c38"/><circle r="35" fill="#d5decd" stroke="#465768" stroke-width="3"/>
  <circle r="29" fill="#334754"/>
  <path d="M0-30V30M-30 0H30M-21-21L21 21M-21 21L21-21" stroke="#c4d4d5" stroke-width="4"/>
  <circle r="13" fill="#b9cdd1" stroke="#172f3a" stroke-width="4"/>
</g>`;

function friend(left) {
  const name = left ? "ravi" : "aman";
  const shirt = left ? "#ed6346" : "#137d82", seam = left ? "#9a3831" : "#07515c";
  const skin = left ? "#c47142" : "#e79856";
  return `<g transform="translate(${left ? 133 : 407} 0) scale(${left ? 1 : -1} 1)">
    <ellipse cy="424" rx="74" ry="9" fill="#8a4e3f" opacity=".24"/>
    <path d="M-37 285L-32 411H-8L1 313 16 411H43L36 285Z" fill="#203d54"/>
    <path d="M-28 298L-22 393M24 302L34 393" stroke="#385770" stroke-width="7"/>
    <path d="M-39 402h31l12 10q9 14-7 14h-40zM15 402h25l25 13q3 11-5 11H12z" fill="#fff2cb" stroke="#253236" stroke-width="4"/>
    <g class="${name}-upper">
      <path d="M-39 219Q-81 281-38 306" stroke="${skin}" stroke-width="22" stroke-linecap="round" fill="none"/>
      <path d="M-18 192Q-52 188-67 250L-44 259L-43 300Q-2 313 41 300L43 244L54 227Q48 191 17 192Z" fill="${shirt}" stroke="${seam}" stroke-width="3"/>
      <path d="M-41 242L-37 292M5 221L7 299" stroke="${seam}" stroke-width="3" opacity=".6"/>
      <path d="M-34 232h24v22l-12 6-12-6Z" fill="${seam}" opacity=".6"/>
      <path d="M-13 172v25l17 16 14-15v-28" fill="${skin}"/>
      <path d="M-16 187L4 212-12 220-30 193ZM21 185L5 212 24 220 32 194Z" fill="#ffefa9"/>
      <g class="${name}-head">
        <path d="M-46 130Q-49 78 10 80Q64 83 56 145L63 154 54 158Q53 191 14 191Q-22 192-37 163Z" fill="${skin}" stroke="#753e2f" stroke-width="3"/>
        <path d="${left ? "M-45 154Q-74 127-51 101Q-58 80-28 76Q-14 51 20 68Q39 77 59 57Q75 85 52 101Q39 115 1 110Q-21 106-28 128L-29 158Z" : "M-42 157Q-78 134-53 103C-69 80-37 66-24 72Q-10 46 16 65Q42 50 49 74Q81 80 55 111Q28 97 15 111Q0 129-17 109L-28 151Z"}" fill="#242935"/>
        <path d="M-38 99Q-12 78 20 89" fill="none" stroke="#48424a" stroke-width="8" stroke-linecap="round"/>
        <ellipse cx="-36" cy="149" rx="11" ry="14" fill="${skin}"/>
        <path d="M-38 145q9-4 7 8" stroke="#8e4938" stroke-width="3" fill="none"/>
        <g class="${name}-eyes">
          <ellipse cx="1" cy="136" rx="12" ry="15" fill="#fffcec"/><ellipse cx="41" cy="134" rx="10" ry="14" fill="#fffcec"/>
          <ellipse cx="6" cy="137" rx="6" ry="9" fill="#222532"/><ellipse cx="45" cy="135" rx="5" ry="8" fill="#222532"/>
          <path d="M7 133h1M46 132h1" stroke="white" stroke-width="4" stroke-linecap="round"/>
        </g>
        <path d="M-12 119Q-2 111 10 117M33 116Q43 109 51 117" stroke="#352a2b" stroke-width="5" stroke-linecap="round" fill="none"/>
        ${left ? "" : '<g fill="none" stroke="#28394a" stroke-width="3"><circle cx="1" cy="136" r="18"/><circle cx="43" cy="134" r="16"/><path d="M19 134h8M-17 132l-19-3"/></g>'}
        <path d="M23 138l4 13-8 1" stroke="#9f5437" stroke-width="3" fill="none" stroke-linejoin="round"/>
        <g class="${name}-mouth"><path d="M5 163Q24 168 42 160Q28 191 5 163Z" fill="#602d29"/>
          <path d="M9 164Q22 168 39 162L34 169Q24 172 14 169Z" fill="#fffbdf"/></g>
      </g>
      <g class="${name}-arm">
        <path d="M36 217L62 265" stroke="${seam}" stroke-width="31" stroke-linecap="round"/>
        <path d="M36 217L62 265" stroke="${shirt}" stroke-width="25" stroke-linecap="round"/>
        <g class="${name}-hand">
          <path d="M62 265L114 247" stroke="${skin}" stroke-width="20" stroke-linecap="round"/>
          <path d="M105 240l13-13q7-5 6 8l22-4q11 1-2 11l-18 11-15 1Z" fill="${skin}"/>
          ${left ? "" : '<path d="M93 243l8 19" stroke="#162f41" stroke-width="9"/><circle cx="97" cy="251" r="6" fill="#ffe096"/>'}
        </g>
      </g>
    </g>
  </g>`;
}

const buildings = Array.from({ length: 8 }, (_, i) => `
  <g transform="translate(${i * 76 - 26} ${[88,176,161,205,169,135,192,94][i]})">
    <rect width="75" height="250" fill="${["#d97752","#eea05f","#d68457"][i%3]}"/>
    <path d="M-4 0h84M-4 75h84" stroke="#a95741" stroke-width="7"/>
    <path d="M15 0v-26h29V0" fill="#925342"/>
    <path d="M11 16h19v34H11zm33 0h19v34H44zM11 95h19v34H11zm33 0h19v34H44z" fill="#774e44"/>
    <path d="M9 54h58M9 133h58" stroke="#ffcb83" stroke-width="6"/>
  </g>`).join("");

export function setStage(container) {
  // Only static illustration markup goes into the SVG. Captions use textContent.
  container.innerHTML = `<svg viewBox="0 0 540 470" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="sunset" x2="0" y2="1"><stop stop-color="#fd9a66"/><stop offset="1" stop-color="#ffe9ab"/></linearGradient>
      <linearGradient id="road" x2="0" y2="1"><stop stop-color="#d2825e"/><stop offset="1" stop-color="#ffcf91"/></linearGradient>
    </defs>
    <path d="M-900 0h2340v335H-900z" fill="url(#sunset)"/>
    <circle cx="274" cy="130" r="75" fill="#ffe199"/><circle cx="274" cy="130" r="57" fill="#fff2bc"/>
    <g class="birds" stroke="#975744" stroke-width="3" fill="none"><path d="M228 90q9-3 13 6 4-10 13-8m19-24q7-3 11 4 4-8 11-5m-5 51q9-3 13 6 4-10 13-8"/></g>
    <g opacity=".83">
      <g id="street-houses">${buildings}</g>
      <use href="#street-houses" x="-608"/><use href="#street-houses" x="608"/>
    </g>
    <path d="M-900 279h2340v59H-900" fill="#619282"/>
    <path d="M-900 279h2340" stroke="#317067" stroke-width="14"/>
    <path d="M-900 329h2340v141H-900z" fill="url(#road)"/>
    <path d="M-900 338h2340" stroke="#8c6451" stroke-width="9"/>
    <path d="M0 20Q246 113 540 24M0 13Q155 76 292 37T540 9" fill="none" stroke="#634032" stroke-width="2"/>
    <path d="M6 23Q246 114 538 25" stroke="#764639" stroke-width="15" stroke-dasharray="2 38" fill="none"/>
    <path d="M6 28Q246 124 538 30" stroke="#ffec9e" stroke-width="8" stroke-dasharray="1 39" stroke-linecap="round" fill="none"/>
    <g class="actors">
      ${friend(true)}${friend(false)}
      <g class="bike">
        <ellipse cx="266" cy="437" rx="167" ry="12" fill="#733a32" opacity=".45"/>
        ${wheel(170)}${wheel(363)}
        <g stroke-linecap="round" stroke-linejoin="round">
          <path d="M170 393l68-6 72-58 53 64m-193 0 38-60 64 6-22 56Z" stroke="#152f42" stroke-width="12" fill="none"/>
          <path d="M155 331l87 17-19 24h-31zM130 356q25-34 68-8l-8 8q-25-15-60 0" fill="#d43826" stroke="#822c21" stroke-width="3"/>
          <path d="M148 322q31-8 102 4l-10 17-84-3z" fill="#233240" stroke="#172737" stroke-width="4"/>
          <rect x="224" y="343" width="58" height="53" rx="13" fill="#395259" stroke="#122f3a" stroke-width="6"/>
          <path d="M232 350h41m-41 8h41m-41 8h41m-41 8h41" stroke="#a6c3be" stroke-width="4"/>
          <path d="M241 338Q262 295 302 313L317 332 283 350 246 345Z" fill="#ef432a" stroke="#882e2b" stroke-width="4"/>
          <path d="M259 326q17-12 33-8" fill="none" stroke="#ffbf6c" stroke-width="6"/>
          <path d="M363 393l-52-101-23-5" stroke="#c8d4ce" stroke-width="8" fill="none"/>
          <path d="M290 288h25l8 14" stroke="#243746" stroke-width="7" fill="none"/>
          <path d="M311 302l25-22" stroke="#243746" stroke-width="4"/><ellipse cx="338" cy="278" rx="10" ry="7" fill="#234055"/>
          <circle cx="332" cy="311" r="15" fill="#fff4a6" stroke="#364953" stroke-width="5"/>
          <path d="M326 352q34-22 65-1" stroke="#e33f28" stroke-width="9" fill="none"/>
          <path d="M151 402l119-5q35 1 16-40" stroke="#18323e" stroke-width="16" fill="none"/>
          <path d="M151 400l119-5" stroke="#abc1c0" stroke-width="7"/>
        </g>
      </g>
    </g>
    <g class="bike-thought">
      <circle cx="353" cy="141" r="6" fill="#fff9df"/><circle cx="335" cy="117" r="10" fill="#fff9df"/>
      <rect x="157" y="27" width="209" height="78" rx="35" fill="#fff9df" stroke="#905538" stroke-width="3"/>
      <text x="261" y="79" fill="#7b3327" font-size="39" font-weight="800" text-anchor="middle">₹40,000?</text>
    </g>
    <g class="bike-stat">
      <path fill="#073f3c" d="M-900 -900h2340v2270H-900z"/>
      <circle cx="270" cy="233" r="147" stroke="#376e60" stroke-width="26" fill="none"/>
      <circle class="stat-ring" cx="270" cy="233" r="147" stroke="#ffcb54" stroke-width="26" stroke-linecap="round" fill="none" transform="rotate(-90 270 233)" pathLength="200"/>
      <text text-anchor="middle" x="270" y="244" font-size="106" font-weight="800" fill="#fff9df">161</text>
      <text text-anchor="middle" x="270" y="306" font-size="47" font-weight="700" fill="#ffd36c">/ 200</text>
    </g>
  </svg>`;
  const find = cls => container.querySelector("." + cls);
  const rotate = (cls, deg, x, y) => find(cls).setAttribute("transform", `rotate(${deg} ${x} ${y})`);
  const scale = (cls, y, origin) => find(cls).setAttribute("transform", `translate(0 ${origin * (1-y)}) scale(1 ${y})`);
  return (n, phase, level, calm) => {
    const wave = calm ? 0 : Math.sin(phase * Math.PI * 4);
    const point = calm ? 1 : Math.min(1, phase * 6);
    const speaking = level * 4;
    for (const actor of ["aman", "ravi"]) {
      const active = (actor === "ravi" ? n === 0 || n === 2 : n === 1 || n === 5);
      const lean = active ? -3 * point + wave * 2 : 0;
      rotate(actor+"-upper", lean, 0, 290);
      rotate(actor+"-head", actor === "aman" && n === 3 ? -11 : (active ? wave * 3 + speaking : -4), 0, 183);
      scale(actor+"-mouth", active ? .28 + level : .24, 164);
      scale(actor+"-eyes", !calm && Math.abs(phase - (actor === "ravi" ? .45 : .69)) < .018 ? .1 : 1, 135);
    }
    rotate("ravi-hand", n === 0 ? 54 + 10 * wave : n === 2 ? -17 + 9 * wave : 82, 62, 265);
    rotate("aman-arm", n === 1 || n === 3 ? -27 * point : n === 5 ? -9 : 12, 36, 217);
    rotate("aman-hand", n === 1 || n === 3 ? -104 * point : n === 5 ? -46 + wave * 6 : 78, 62, 265);
    find("birds").setAttribute("transform", `translate(${calm ? 0 : phase * 14} ${wave * 2})`);
    find("bike").setAttribute("transform", `translate(${n === 0 ? -8 * Math.sin(point * Math.PI) : 0} 0)`);
    find("stat-ring").setAttribute("stroke-dasharray", (calm ? 161 : 161 * Math.min(1, phase * 3)) + " 200");
  };
}
