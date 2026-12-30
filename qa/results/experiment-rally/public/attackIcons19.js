// Original emblems for V19. Keep the silhouettes readable at 32 CSS pixels.
const icons={
  sword:`<path fill="#06101c" stroke="#2d190d" stroke-width="3" d="m22 35 23-26 14-4-4 14-26 23z"/>
  <path fill="#c5ecff" d="m22 35 23-26 14-4-4 14-26 23z"/>
  <path fill="#fffbea" d="M22 35 45 9 59 5 26 39Z"/>
  <path fill="#5791ac" d="M28 40 59 5 53 16Z"/>
  <path stroke="#2f1d19" stroke-width="7" d="M10 54 26 38"/>
  <path stroke="#f3c473" stroke-width="2.5" stroke-dasharray="2 2" d="M10 54 26 38"/>
  <path stroke="#5c321c" stroke-width="1.6" fill="#ffd57f" d="m9 30 6-4 22 22-4 7-3-8-13-13zM5 54l5-5 6 6-6 5z"/>
  <path fill="#fff7c9" d="m9 30 6-4 22 22-17-13z"/>
  <path fill="#39aee5" stroke="#ffdf94" stroke-width="2" d="m18 39 7-7 7 7-7 7z"/>
  <path fill="#fff8c0" d="m43 5 1 7 7 1-7 1-1 7-1-7-7-1 7-1z"/>`,
  tower:`<path fill="#e4ae61" d="M8 9h11v9h8V9h10v9h8V9h11v17l-6 5 3 18 5 3v5H6v-5l5-3 3-18-6-5Z"/>
  <path fill="#ffedbb" d="M8 9h11v9h8V9h10v9h8V9h11v15H8zM16 31h15L24 49H13Z"/>
  <path fill="#a45c32" d="M32 27h21l-4 4 3 18H32Z"/>
  <path fill="#402733" d="M13 27h38v4H13zM25 57V44q7-12 14 0v13ZM10 50h13v3H10zm31 0h13v3H41z"/>
  <path fill="#ffce68" d="M30 55v-9l2-3 2 3v9z"/>`,
  creep:`<path fill="#f47458" d="M25 19Q23 6 42 3l13 8-9 8-14-1Z"/>
  <path fill="#ffca83" d="M24 18Q25 6 42 3l9 6q-18-4-21 9Z"/>
  <path fill="#badeef" d="M8 33q3-20 24-20t24 20l3 5-4 3-3 14-12 5V43l9-6-13 4-4 15-4-15-13-4 9 6v17l-12-5-3-14-4-3Z"/>
  <path fill="#5a8bab" d="m35 17 2 15h16Q49 19 35 17M51 42l-8 4v10l7-4zM13 42l8 4v10l-7-4Z"/>
  <path fill="#fff4cd" d="M28 17Q14 21 12 32l13-3z"/>
  <path fill="#efb35d" d="M6 36l22-5 4-20 4 20 22 5-22 1-4 17-4-17Z"/>
  <path fill="#ffe9ab" d="M32 11v43l-4-17-22-1 22-5Z"/>`
}

export const attackControls=Object.entries(icons).map(([key,art],i)=>{
  const label=['Đánh thường','Đánh trụ','Đánh lính'][i]
  const id=['m19Attack','m19Tower','m19Creep'][i]
  const tip=['Ưu tiên tướng · Kéo để khóa địch','Chỉ đánh công trình','Ưu tiên lính có thể kết liễu'][i]
  return `<button id="${id}" data-strike="${key}" aria-label="${label}" title="${label} · ${tip}">
    <svg viewBox="0 0 64 64" aria-hidden="true">${art}</svg></button>`
}).join('')
