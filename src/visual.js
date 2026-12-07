
/* Visual-only enhancements. The board engine and multiplayer protocol remain unchanged. */
export function useBoardMotion(React, boardRef, fen, flip, last) {
  const previous = React.useRef(null)
  const dropped = React.useRef(null)
  React.useLayoutEffect(() => {
    const before = previous.current
    previous.current = { fen, flip }
    const drop = dropped.current
    dropped.current = null
    if (!before || before.flip !== flip || !last ||
        last.before !== before.fen || last.after !== fen ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const board = boardRef.current
    if (!board || !board.animate) return
    const animations = [], raised = []
    const square = s => board.querySelector('[data-square="' + s + '"]')
    function slide(from, to, landed = false) {
      const a = square(from), b = square(to), piece = b?.querySelector('.piece')
      if (!a || !b || !piece) return
      const first = a.getBoundingClientRect(), end = b.getBoundingClientRect()
      b.classList.add('moving-square')
      raised.push(b)
      const motion = piece.animate([
        { transform: landed ? 'scale(1.09)' :
          'translate(' + (first.left - end.left) + 'px,' + (first.top - end.top) + 'px)' },
        { transform: 'translate(0,0) scale(1)' },
      ], { duration: landed ? 115 : 180, easing: 'cubic-bezier(.2,.75,.25,1)' })
      motion.onfinish = () => b.classList.remove('moving-square')
      animations.push(motion)
    }
    slide(last.from, last.to, drop?.fen === before.fen &&
      drop.from === last.from && drop.to === last.to)
    if (last.flags.includes('k')) slide('h' + last.from[1], 'f' + last.from[1])
    if (last.flags.includes('q')) slide('a' + last.from[1], 'd' + last.from[1])
    if (last.captured) {
      const target = square(last.to)
      if (target) animations.push(target.animate([
        { boxShadow: 'inset 0 0 0 4px rgba(255,220,130,.95)' },
        { boxShadow: 'inset 0 0 0 0 rgba(255,220,130,0)' },
      ], { duration: 280, easing: 'ease-out' }))
    }
    return () => {
      animations.forEach(a => a.cancel())
      raised.forEach(s => s.classList.remove('moving-square'))
    }
  }, [fen, flip])
  return (from, to) => { dropped.current = { from, to, fen } }
}

export function SkinStudio({ p, save, ui }) {
  const { React, Board, Piece, Chess, boards, skins, types, names } = ui
  const h = React.createElement
  const [board, setBoard] = React.useState(p.board)
  const [look, setLook] = React.useState(() => ({ ...p.look }))
  const [game, setGame] = React.useState(() => new Chess())
  const [tab, setTab] = React.useState('sets')
  const [type, setType] = React.useState('n')
  const [busy, setBusy] = React.useState(false)
  const setName = skins.find(n => types.every(t => look[t] === n))
  const same = board === p.board && types.every(t => look[t] === p.look[t])
  const textures = { Madera:'madera', Mármol:'marmol', Espacial:'espacial', Retro:'retro' }
  const card = (id, selected, label, art, select, accessibleLabel) =>
    h('button', { key:id, type:'button', className:'skin-card' + (selected ? ' is-selected' : ''),
      'aria-label':accessibleLabel || label, 'aria-pressed':selected, onClick:select },
      art, h('span', { className:'skin-card-caption' }, label,
        selected && h('span', { className:'skin-check', 'aria-hidden':true }, '✓')))
  const samples = (n, individual = false) => h('span', {
      className:'skin-art' + (individual ? ' individual-art' : ''), 'aria-hidden':true,
      style:{ '--sample-light': boards[board][0], '--sample-dark': boards[board][1] },
    }, ...(individual ? ['w','b'].map(c => h(Piece,{ key:c,type,color:c,skin:n }))
      : ['r','n','b','q','k','p'].map((t,i) => h(Piece,{ key:t,type:t,color:i%2?'b':'w',skin:n }))))
  const boardSample = (n, colors) => h('span', {className:'board-sample','aria-hidden':true},
    ...Array.from({ length:16 }, (_,i) => h('span', {key:i,
      style:{backgroundColor:colors[(Math.floor(i/4)+i%4)%2],
        backgroundImage:textures[n] ? 'url(./art/textura-' + textures[n] + '.webp)' : undefined,
        backgroundBlendMode:'multiply', backgroundSize:'cover'}})))
  const tabs = [['sets','Conjuntos completos'],['pieces','Por pieza'],['boards','Tableros']]
  return h(React.Fragment,null,
    h('div',{className:'page-title studio-title'},h('div',null,
      h('h1',null,'Personalización'),
      h('p',null,'Tu tablero. Tus piezas. Tu estilo.'))),
    h('div',{className:'studio-layout'},
      h('section',{className:'box studio-catalog','aria-label':'Catálogo de skins'},
        h('div',{className:'studio-catalog-head'},h('span',{className:'studio-eyebrow'},'COLECCIÓN RANDOM CHESS'),
          h('h2',null,'Elige tu estilo'),h('p',{className:'muted'},'Combina las apariencias como quieras. Todas son gratuitas.')),
        h('div',{className:'studio-tabs','aria-label':'Categorías de personalización'},
          ...tabs.map(([id,label])=>h('button',{key:id,type:'button','aria-pressed':tab===id,
            className:tab===id?'chosen':'',onClick:()=>setTab(id)},label))),
        tab==='pieces' && h('div',{className:'piece-tabs','aria-label':'Tipo de pieza'},
          ...types.map(t=>h('button',{key:t,type:'button','aria-pressed':type===t,
            className:type===t?'chosen':'',onClick:()=>setType(t)},
            h(Piece,{type:t,skin:look[t]}),h('span',null,names[t])))),
        h('div',{className:'studio-grid'},
          ...(tab==='boards' ? Object.entries(boards).map(([n,colors]) =>
            card(n,board===n,n,boardSample(n,colors),()=>setBoard(n),'Tablero '+n))
            : skins.map(n=>card(n,tab==='sets'?setName===n:look[type]===n,n,
              samples(n,tab==='pieces'),
              ()=>setLook(old=>tab==='sets'?Object.fromEntries(types.map(t=>[t,n])):{...old,[type]:n}),
              tab==='sets'?'Conjunto '+n:names[type]+' '+n)))),
        h('p',{className:'studio-note muted'},'Tus rivales verán las skins de tus piezas. El tablero solo cambia en tu dispositivo.')),
      h('section',{className:'box studio-preview','aria-label':'Vista previa'},
        h('div',{className:'preview-top'},h('div',null,
          h('span',{className:'studio-eyebrow'},'EN DIRECTO'),h('h2',null,'Vista previa')),
          h('button',{type:'button',onClick:()=>setGame(new Chess())},'Reiniciar')),
        h(Board,{game,theme:board,looks:{w:look,b:look},onMove:(from,to,promotion)=>{
          const next=new Chess()
          if(game.history().length)next.loadPgn(game.pgn())
          next.move({from,to,promotion})
          setGame(next)
        }}),
        h('div',{className:'preview-summary'},h('div',null,h('small',null,'Tablero'),h('b',null,board)),
          h('div',null,h('small',null,'Piezas'),h('b',null,setName||'Personalizado'))),
        h('div',{className:'preview-actions'},
          h('button',{type:'button',onClick:()=>{setBoard(p.board);setLook({...p.look})},disabled:same||busy},'Restaurar'),
          h('button',{type:'button',className:'primary',disabled:busy,onClick:async()=>{
            setBusy(true)
            try{await save({look,board})}finally{setBusy(false)}
          }},busy?'Guardando…':'Guardar personalización')),
        h('small',{className:'muted'},same?'Personalización actual.':'Tienes cambios sin guardar.'))))
}
