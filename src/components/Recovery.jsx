import React from 'react'
export class Recovery extends React.Component {
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(error){console.error('Random Chess: error de interfaz',error)}
 render(){
   if(!this.state.failed)return this.props.children
   return <main className="box"><h1>Recuperar Random Chess</h1><p>Esta vista no se pudo abrir. Puedes volver al inicio y conservar tu perfil.</p><button onClick={()=>{location.hash='inicio';this.setState({failed:false})}}>Volver al inicio</button><button onClick={()=>window.recoverChess()}>Actualizar los archivos del juego</button></main>
 }
}
