import {readFile} from 'node:fs/promises'
import {Pool} from 'pg'
export async function openStore(){
  let driver
  if(process.env.DATABASE_URL) driver=new Pool({connectionString:process.env.DATABASE_URL,max:5})
  else {
    if(process.env.NODE_ENV==='production'||process.env.RENDER)throw Error('DATABASE_URL es obligatoria en producción')
    const {PGlite}=await import('@electric-sql/pglite')
    driver=new PGlite(process.env.DATA_DIR||'data')
  }
  const migration=await readFile(new URL('./migrations/001.sql',import.meta.url),'utf8')
  if(driver.exec)await driver.exec(migration);else await driver.query(migration)
  const rows=async(sql,args=[])=>(await driver.query(sql,args)).rows
  return {rows,async transaction(fn){
    if(driver.transaction)return driver.transaction(tx=>fn((sql,args)=>tx.query(sql,args)))
    const conn=await driver.connect()
    try{await conn.query('BEGIN');await fn((sql,args)=>conn.query(sql,args));await conn.query('COMMIT')}
    catch(e){await conn.query('ROLLBACK');throw e}finally{conn.release()}
  }}
}
