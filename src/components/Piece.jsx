import React from 'react'
import { skins } from '../../shared/chess.js'
export const names = {
  p: 'Peón',
  r: 'Torre',
  n: 'Caballo',
  b: 'Alfil',
  q: 'Reina',
  k: 'Rey',
}
const outlines = {
  p: 'M18 51 Q18 47 24 44 Q29 37 28 32 C17 28 20 14 30 13 C43 11 47 26 36 32 Q35 38 41 44 Q47 47 46 51Z',
  r: 'M18 49 22 43 24 26 19 23 16 11 24 11 24 17 29 17 29 10 35 10 35 17 40 17 40 11 48 11 45 23 40 26 42 43 46 49Z',
  n: 'M16 50 Q18 42 26 36 L34 29 27 30 21 34 13 30 17 23 26 13 32 12 32 6 39 12 40 8 Q53 20 48 42 L46 50Z',
  b: 'M17 50 Q19 46 25 43 L29 35 Q16 29 24 18 L33 7 Q46 22 43 28 Q42 32 35 35 L39 43 Q45 46 47 50Z',
  q: 'M17 49 22 43 14 19 26 28 32 12 38 28 50 19 42 43 47 49Z',
  k: 'M18 50 24 43 25 34 Q13 24 22 19 Q27 16 32 22 Q40 15 45 20 Q51 26 39 34 L40 43 46 50Z',
}
const accents = {
  p: 'M26 37h12',
  r: 'M24 26h16',
  n: 'm25 21 4-2m9-3q8 12 5 25',
  b: 'm33 16-6 10m0 11h10',
  q: 'M23 40h18',
  k: 'M25 34h14',
}
const palettes = [
  ['#fff4de', '#332e37'],
  ['#eed7ad', '#47404a'],
  ['#fff1cf', '#34364c'],
  ['#fff', '#34343d'],
  ['#c3f6fb', '#35546a'],
  ['#ffe9a1', '#70552d'],
  ['#e5e8ef', '#3d4c5b'],
  ['#f8def7', '#51425e'],
  ['#c2ffea', '#334357'],
  ['#f7d7aa', '#5e4246'],
]
export function Piece({ type = 'n', color = 'w', skin = 'Clásicas' }) {
  const i = Math.max(0, skins.indexOf(skin)),
    [light, dark] = palettes[i],
    fill = color === 'w' ? light : dark,
    stroke = color === 'w' ? '#37323a' : '#e8dcca',
    detail = color === 'w' ? dark : light
  const pixel = i === 2 || i === 6,
    edge = pixel ? 'miter' : 'round'
  const pixelPaths = {
    p: 'M19 50V45H24V38H28V32H23V18H27V14H37V18H41V32H36V38H40V45H45V50Z',
    n: 'M16 50V43H22V38H28V32H33V28H26V31H16V23H21V18H26V13H32V7H37V12H42V17H46V24H49V42H45V50Z',
    b: 'M19 50V45H25V38H28V33H23V27H21V22H25V17H29V11H35V17H39V22H43V31H38V37H36V41H41V46H45V50Z',
  }
  return (
    <svg
      className="piece"
      data-skin={skin}
      viewBox="0 0 64 64"
      aria-hidden="true"
    >
      <g
        fill={fill}
        stroke={stroke}
        strokeWidth={i === 3 ? 1.4 : 2.2}
        strokeLinejoin={edge}
        strokeLinecap={edge === 'round' ? 'round' : 'square'}
      >
        {type === 'k' && <path d="M29 21v-7h-5V9h5V4h6v5h5v5h-5v7Z" />}
        <path d={(pixel && pixelPaths[type]) || outlines[type]} />
        {type === 'q' &&
          [
            [14, 18],
            [32, 11],
            [50, 18],
          ].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.8" />)}
        <path
          d={
            pixel
              ? 'M16 49H48V53H51V57H13V53H16Z'
              : 'M18 49 Q32 47 46 49 L51 56 Q32 59 13 56Z'
          }
        />
      </g>
      {i !== 3 && (
        <path
          d={accents[type]}
          stroke={detail}
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
      )}
      {[1, 4, 5, 7, 8, 9].includes(i) && (
        <path
          d={
            i === 4
              ? 'm25 46 7-9 5 9z'
              : i === 7
                ? 'm31 39 2-3 2 3-2 3z'
                : 'M21 52q11-2 22 0'
          }
          stroke={detail}
          strokeWidth="1.8"
          fill="none"
        />
      )}
    </svg>
  )
}
export function Avatar({ value = 'knight', small = false }) {
  const t =
    { knight: 'n', rook: 'r', bishop: 'b', pawn: 'p', queen: 'q', king: 'k' }[
      value
    ] || 'n'
  return (
    <span className={'avatar ' + (small ? 'small ' : '') + 'av-' + t}>
      {value?.startsWith('data:image/') ? (
        <img src={value} alt="Avatar del jugador" />
      ) : (
        <Piece type={t} />
      )}
    </span>
  )
}
