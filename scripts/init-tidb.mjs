import fs from 'node:fs'
import path from 'node:path'
import mysql from 'mysql2/promise'

// Load .env manually so the script works standalone without extra dotenv dependency
const envPath = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim()
    if (!process.env[key]) process.env[key] = val
  }
}

const host = process.env.TIDB_HOST
const port = Number(process.env.TIDB_PORT || 4000)
const user = process.env.TIDB_USER
const password = process.env.TIDB_PASSWORD
const database = (process.env.TIDB_DATABASE || 'rekapin').replace(/[^a-zA-Z0-9_]/g, '') || 'rekapin'
const caPath = process.env.TIDB_CA_PATH || ''

if (!host || !user || !password) {
  console.error('ERROR: TIDB_HOST, TIDB_USER, dan TIDB_PASSWORD wajib diisi di .env')
  process.exit(1)
}

const ssl = {
  minVersion: 'TLSv1.2',
  rejectUnauthorized: true,
  ...(caPath && fs.existsSync(caPath) ? { ca: fs.readFileSync(caPath, 'utf8') } : {}),
}

async function main() {
  console.log(`Connecting to TiDB Cloud: ${host}:${port} as ${user}...`)
  const conn = await mysql.createConnection({ host, port, user, password, ssl, multipleStatements: true })
  try {
    const [ver] = await conn.query('SELECT VERSION() AS version')
    console.log('Connected! Version:', ver[0]?.version)

    const schemaSql = fs.readFileSync(path.resolve(process.cwd(), 'server/db/schema.sql'), 'utf8')
    await conn.query(schemaSql)
    await conn.query(`USE \`${database}\``)

    const [tables] = await conn.query('SHOW TABLES')
    console.log(`Database '${database}' ready with ${tables.length} tables:`, tables.map((r) => Object.values(r)[0]).join(', '))
  } finally {
    await conn.end()
  }
}

main().catch((err) => {
  console.error('TiDB connection failed:', err.message)
  process.exit(1)
})
