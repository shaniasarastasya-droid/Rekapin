import fs from 'node:fs'
import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise'
import {
  createSeedState,
  type Announcement,
  type AppNotification,
  type Attachment,
  type Attendance,
  type ChecklistItem,
  type DailyGuide,
  type DailyLog,
  type DocumentCategory,
  type LeaveRequest,
  type LeaveStatus,
  type LeaveType,
  type LogComment,
  type LogRevision,
  type LogRevisionSnapshot,
  type DocumentMonthScope,
  type EvaluationScores,
  type EvaluationStatus,
  type EvaluationTemplate,
  type FinalReportStatus,
  type FinalReportSubmission,
  type GuideFile,
  type InternProfile,
  type InternshipMonth,
  type LogStatus,
  type NotificationTarget,
  type NotificationType,
  type PerformanceEvaluation,
  type ReferenceDocument,
  type RekapinState,
  type Role,
  normalizeEvaluationScores,
} from '#shared/types/internship'

let pool: Pool | null = null
let initPromise: Promise<void> | null = null

interface TidbConfig {
  host: string
  port: number
  user: string
  password: string
  database: string
  caPath: string
}

function getTidbConfig(): TidbConfig {
  const rc = useRuntimeConfig()
  return {
    host: String(rc.tidbHost || process.env.TIDB_HOST || ''),
    port: Number(rc.tidbPort || process.env.TIDB_PORT || 4000),
    user: String(rc.tidbUser || process.env.TIDB_USER || ''),
    password: String(rc.tidbPassword || process.env.TIDB_PASSWORD || ''),
    database: String(rc.tidbDatabase || process.env.TIDB_DATABASE || 'rekapin'),
    caPath: String(rc.tidbCaPath || process.env.TIDB_CA_PATH || ''),
  }
}

export function isTidbConfigured(): boolean {
  const cfg = getTidbConfig()
  return Boolean(cfg.host && cfg.user && cfg.password)
}

function buildSslOption(caPath: string) {
  const ssl: { minVersion: string; rejectUnauthorized: boolean; ca?: string } = {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  }
  if (caPath && fs.existsSync(caPath)) {
    ssl.ca = fs.readFileSync(caPath, 'utf8')
  }
  return ssl
}

function sanitizeIdentifier(name: string): string {
  const clean = name.replace(/[^a-zA-Z0-9_]/g, '')
  return clean || 'rekapin'
}

export async function getTidbPool(): Promise<Pool> {
  if (pool) return pool
  const cfg = getTidbConfig()
  if (!cfg.host || !cfg.user || !cfg.password) {
    throw new Error('Konfigurasi TiDB Cloud (TIDB_HOST, TIDB_USER, TIDB_PASSWORD) belum lengkap.')
  }

  const dbName = sanitizeIdentifier(cfg.database)
  const ssl = buildSslOption(cfg.caPath)

  // Ensure database exists first (connect without default database)
  const bootstrapConn = await mysql.createConnection({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    ssl,
  })
  try {
    await bootstrapConn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``)
  } finally {
    await bootstrapConn.end()
  }

  pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: dbName,
    ssl,
    waitForConnections: true,
    connectionLimit: 6,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
  })

  return pool
}

const TABLE_DDL = [
  `CREATE TABLE IF NOT EXISTS intern_profiles (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    nama_lengkap VARCHAR(255) NOT NULL,
    nim_instansi VARCHAR(255) NOT NULL,
    divisi_posisi VARCHAR(255) NOT NULL,
    nama_pembimbing VARCHAR(255) NOT NULL,
    whatsapp VARCHAR(64) NOT NULL,
    start_date VARCHAR(16) NOT NULL,
    end_date VARCHAR(16) NOT NULL,
    final_report_deadline VARCHAR(16) NOT NULL DEFAULT '',
    evaluation_deadline VARCHAR(16) NOT NULL DEFAULT '',
    schedule_notes TEXT NULL,
    updated_at VARCHAR(40) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS daily_logs (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    log_date VARCHAR(16) NOT NULL UNIQUE,
    month TINYINT NOT NULL,
    week TINYINT NOT NULL,
    aktivitas TEXT NOT NULL,
    hasil TEXT NOT NULL,
    kendala_solusi TEXT NOT NULL,
    jam_kerja VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    checklist_json LONGTEXT NOT NULL,
    feedback TEXT NOT NULL,
    signed_confirmed TINYINT(1) NOT NULL DEFAULT 0,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_daily_logs_date (log_date),
    INDEX idx_daily_logs_month_status (month, status)
  )`,
  `CREATE TABLE IF NOT EXISTS log_attachments (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    log_id VARCHAR(64) NOT NULL,
    log_date VARCHAR(16) NOT NULL,
    kind VARCHAR(24) NOT NULL,
    source VARCHAR(24) NOT NULL,
    name VARCHAR(255) NOT NULL,
    mime VARCHAR(128) NOT NULL,
    data_url LONGTEXT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    INDEX idx_attachments_log_id (log_id),
    INDEX idx_attachments_log_date (log_date)
  )`,
  `CREATE TABLE IF NOT EXISTS daily_guides (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    month TINYINT NOT NULL,
    scope VARCHAR(24) NOT NULL,
    scope_value VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    instructions TEXT NOT NULL,
    checklist_json LONGTEXT NOT NULL,
    attachment_name VARCHAR(255) NOT NULL,
    guide_file_json LONGTEXT NULL,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_guides_month (month)
  )`,
  `CREATE TABLE IF NOT EXISTS reference_documents (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(32) NOT NULL,
    month_scope VARCHAR(16) NOT NULL,
    description TEXT NOT NULL,
    content MEDIUMTEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_json LONGTEXT NULL,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_docs_category (category)
  )`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    type VARCHAR(24) NOT NULL,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    date VARCHAR(40) NOT NULL,
    is_read TINYINT(1) NOT NULL DEFAULT 0,
    read_by_json TEXT NULL,
    target_json TEXT NOT NULL,
    INDEX idx_notifications_date (date)
  )`,
  `CREATE TABLE IF NOT EXISTS log_comments (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    log_id VARCHAR(64) NOT NULL,
    role VARCHAR(24) NOT NULL,
    author VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    INDEX idx_log_comments_log_id (log_id),
    INDEX idx_log_comments_created (created_at)
  )`,
  `CREATE TABLE IF NOT EXISTS log_revisions (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    log_id VARCHAR(64) NOT NULL,
    log_date VARCHAR(16) NOT NULL,
    from_status VARCHAR(32) NOT NULL,
    to_status VARCHAR(32) NOT NULL,
    before_json LONGTEXT NOT NULL,
    note TEXT NOT NULL,
    actor_role VARCHAR(24) NOT NULL,
    actor_name VARCHAR(255) NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    INDEX idx_log_revisions_log_id (log_id),
    INDEX idx_log_revisions_created (created_at)
  )`,
  `CREATE TABLE IF NOT EXISTS attendance (
    attendance_date VARCHAR(16) NOT NULL PRIMARY KEY,
    check_in VARCHAR(24) NOT NULL DEFAULT '',
    check_out VARCHAR(24) NOT NULL DEFAULT '',
    note TEXT NOT NULL,
    lat DECIMAL(10,7) NULL,
    lng DECIMAL(10,7) NULL,
    updated_at VARCHAR(40) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS leave_requests (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    start_date VARCHAR(16) NOT NULL,
    end_date VARCHAR(16) NOT NULL,
    type VARCHAR(24) NOT NULL,
    reason TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'Diajukan',
    attachment_json LONGTEXT NULL,
    review_note TEXT NOT NULL,
    reviewed_at VARCHAR(40) NOT NULL DEFAULT '',
    created_at VARCHAR(40) NOT NULL,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_leave_status (status),
    INDEX idx_leave_dates (start_date, end_date)
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    body TEXT NOT NULL,
    date VARCHAR(40) NOT NULL,
    INDEX idx_announcements_date (date)
  )`,
  `CREATE TABLE IF NOT EXISTS evaluation_templates (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    notes TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(128) NOT NULL,
    file_data LONGTEXT NOT NULL,
    created_at VARCHAR(40) NOT NULL,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_eval_tpl_updated (updated_at)
  )`,
  `CREATE TABLE IF NOT EXISTS performance_evaluations (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    intern_name VARCHAR(255) NOT NULL,
    intern_nim VARCHAR(128) NOT NULL,
    company_name VARCHAR(255) NOT NULL,
    period_label VARCHAR(128) NOT NULL,
    scores_json TEXT NOT NULL,
    final_score DECIMAL(5,2) NOT NULL,
    predicate VARCHAR(64) NOT NULL,
    notes TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'Draft',
    document_name VARCHAR(255) NOT NULL DEFAULT '',
    document_mime VARCHAR(128) NOT NULL DEFAULT '',
    document_data_url LONGTEXT NOT NULL,
    submitted_file_name VARCHAR(255) NOT NULL DEFAULT '',
    submitted_mime_type VARCHAR(128) NOT NULL DEFAULT '',
    submitted_file_data LONGTEXT NULL,
    submitted_confirmed TINYINT(1) NOT NULL DEFAULT 0,
    submitted_at VARCHAR(40) NOT NULL DEFAULT '',
    created_at VARCHAR(40) NOT NULL,
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_eval_status (status),
    INDEX idx_eval_updated (updated_at)
  )`,
  `CREATE TABLE IF NOT EXISTS final_reports (
    id VARCHAR(96) NOT NULL PRIMARY KEY,
    intern_name VARCHAR(255) NOT NULL,
    intern_nim VARCHAR(128) NOT NULL DEFAULT '',
    title VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    mime_type VARCHAR(128) NOT NULL,
    file_data LONGTEXT NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'Menunggu Review',
    supervisor_feedback TEXT NOT NULL,
    submitted_at VARCHAR(40) NOT NULL,
    reviewed_at VARCHAR(40) NOT NULL DEFAULT '',
    updated_at VARCHAR(40) NOT NULL,
    INDEX idx_final_reports_status (status),
    INDEX idx_final_reports_updated (updated_at)
  )`,
]

export async function seedTidbDatabase(db: Pool): Promise<void> {
  const seed = createSeedState()
  const now = new Date().toISOString()

  await db.query(
    `REPLACE INTO intern_profiles
     (id, nama_lengkap, nim_instansi, divisi_posisi, nama_pembimbing, whatsapp, start_date, end_date, final_report_deadline, evaluation_deadline, schedule_notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'default-intern',
      seed.profile.namaLengkap,
      seed.profile.nimInstansi,
      seed.profile.divisiPosisi,
      seed.profile.namaPembimbing,
      seed.profile.whatsapp,
      seed.profile.startDate,
      seed.profile.endDate,
      seed.profile.finalReportDeadline ?? '',
      seed.profile.evaluationDeadline ?? '',
      seed.profile.scheduleNotes ?? '',
      now,
    ],
  )

  for (const log of seed.logs) {
    await db.query(
      `REPLACE INTO daily_logs
       (id, log_date, month, week, aktivitas, hasil, kendala_solusi, jam_kerja, status, checklist_json, feedback, signed_confirmed, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        log.id,
        log.date,
        log.month,
        log.week,
        log.aktivitas,
        log.hasil,
        log.kendalaSolusi,
        log.jamKerja,
        log.status,
        JSON.stringify(log.checklist),
        log.feedback,
        log.attachments.some((a) => a.kind === 'bukti') ? 1 : 0,
        log.updatedAt,
      ],
    )
    for (const att of log.attachments) {
      await db.query(
        `REPLACE INTO log_attachments
         (id, log_id, log_date, kind, source, name, mime, data_url, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [att.id, log.id, log.date, att.kind, att.source, att.name, att.mime, att.dataUrl, att.createdAt],
      )
    }
  }

  for (const g of seed.guides) {
    await db.query(
      `REPLACE INTO daily_guides
       (id, month, scope, scope_value, title, instructions, checklist_json, attachment_name, guide_file_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        g.id,
        g.month,
        g.scope,
        g.scopeValue,
        g.title,
        g.instructions,
        JSON.stringify(g.checklist),
        g.attachmentName,
        g.guideFile ? JSON.stringify(g.guideFile) : null,
        g.updatedAt,
      ],
    )
  }

  for (const doc of seed.documents) {
    await db.query(
      `REPLACE INTO reference_documents
       (id, title, category, month_scope, description, content, file_name, file_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        doc.id,
        doc.title,
        doc.category,
        String(doc.month),
        doc.description,
        doc.content,
        doc.fileName,
        doc.file ? JSON.stringify(doc.file) : null,
        doc.updatedAt,
      ],
    )
  }

  for (const n of seed.notifications) {
    await db.query(
      `REPLACE INTO notifications
       (id, type, title, body, date, is_read, read_by_json, target_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        n.id,
        n.type,
        n.title,
        n.body,
        n.date,
        n.read ? 1 : 0,
        JSON.stringify(n.readByRoles ?? []),
        JSON.stringify(n.target),
      ],
    )
  }

  for (const c of seed.logComments) {
    await db.query(
      `REPLACE INTO log_comments (id, log_id, role, author, body, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [c.id, c.logId, c.role, c.author, c.body, c.createdAt],
    )
  }

  for (const r of seed.logRevisions) {
    await db.query(
      `REPLACE INTO log_revisions
       (id, log_id, log_date, from_status, to_status, before_json, note, actor_role, actor_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        r.id,
        r.logId,
        r.date,
        r.fromStatus,
        r.toStatus,
        JSON.stringify(r.before),
        r.note,
        r.actorRole,
        r.actorName,
        r.createdAt,
      ],
    )
  }

  for (const a of seed.attendance) {
    await db.query(
      `REPLACE INTO attendance
       (attendance_date, check_in, check_out, note, lat, lng, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [a.date, a.checkIn, a.checkOut, a.note, a.lat, a.lng, a.updatedAt],
    )
  }

  for (const leave of seed.leaveRequests) {
    await db.query(
      `REPLACE INTO leave_requests
       (id, start_date, end_date, type, reason, status, attachment_json, review_note, reviewed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        leave.id,
        leave.startDate,
        leave.endDate,
        leave.type,
        leave.reason,
        leave.status,
        leave.attachment ? JSON.stringify(leave.attachment) : null,
        leave.reviewNote,
        leave.reviewedAt,
        leave.createdAt,
        leave.updatedAt,
      ],
    )
  }

  for (const a of seed.announcements) {
    await db.query(
      `REPLACE INTO announcements (id, title, body, date) VALUES (?, ?, ?, ?)`,
      [a.id, a.title, a.body, a.date],
    )
  }
}

export async function ensureTidbReady(): Promise<Pool> {
  const db = await getTidbPool()
  if (!initPromise) {
    initPromise = (async () => {
      for (const ddl of TABLE_DDL) {
        await db.query(ddl)
      }
      // Safe column migrations for existing TiDB tables
      const [cols] = await db.query<RowDataPacket[]>(`SHOW COLUMNS FROM daily_logs LIKE 'signed_confirmed'`)
      if (!cols.length) {
        await db.query(`ALTER TABLE daily_logs ADD COLUMN signed_confirmed TINYINT(1) NOT NULL DEFAULT 0`)
      }
      const evalMigrations: [string, string][] = [
        ['submitted_file_name', `ALTER TABLE performance_evaluations ADD COLUMN submitted_file_name VARCHAR(255) NOT NULL DEFAULT ''`],
        ['submitted_mime_type', `ALTER TABLE performance_evaluations ADD COLUMN submitted_mime_type VARCHAR(128) NOT NULL DEFAULT ''`],
        ['submitted_file_data', `ALTER TABLE performance_evaluations ADD COLUMN submitted_file_data LONGTEXT NULL`],
        ['submitted_confirmed', `ALTER TABLE performance_evaluations ADD COLUMN submitted_confirmed TINYINT(1) NOT NULL DEFAULT 0`],
        ['submitted_at', `ALTER TABLE performance_evaluations ADD COLUMN submitted_at VARCHAR(40) NOT NULL DEFAULT ''`],
      ]
      for (const [colName, alterSql] of evalMigrations) {
        const [found] = await db.query<RowDataPacket[]>(`SHOW COLUMNS FROM performance_evaluations LIKE ?`, [colName])
        if (!found.length) {
          await db.query(alterSql)
        }
      }
      const profileMigrations: [string, string][] = [
        ['final_report_deadline', `ALTER TABLE intern_profiles ADD COLUMN final_report_deadline VARCHAR(16) NOT NULL DEFAULT ''`],
        ['evaluation_deadline', `ALTER TABLE intern_profiles ADD COLUMN evaluation_deadline VARCHAR(16) NOT NULL DEFAULT ''`],
        ['schedule_notes', `ALTER TABLE intern_profiles ADD COLUMN schedule_notes TEXT NULL`],
      ]
      for (const [colName, alterSql] of profileMigrations) {
        const [found] = await db.query<RowDataPacket[]>(`SHOW COLUMNS FROM intern_profiles LIKE ?`, [colName])
        if (!found.length) {
          await db.query(alterSql)
        }
      }
      const [notifCols] = await db.query<RowDataPacket[]>(`SHOW COLUMNS FROM notifications LIKE 'read_by_json'`)
      if (!notifCols.length) {
        await db.query(`ALTER TABLE notifications ADD COLUMN read_by_json TEXT NULL`)
      }
      const [rows] = await db.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM intern_profiles')
      const count = Number(rows[0]?.cnt ?? 0)
      if (count === 0) {
        await seedTidbDatabase(db)
      }
    })().catch((err) => {
      initPromise = null
      throw err
    })
  }
  await initPromise
  return db
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export async function loadRekapinStateFromTidb(): Promise<Omit<RekapinState, 'session' | 'liveDate'>> {
  const db = await ensureTidbReady()
  const seed = createSeedState()

  const [
    [profileRows],
    [logRows],
    [attRows],
    [guideRows],
    [docRows],
    [notifRows],
    [commentRows],
    [revisionRows],
    [attendanceRows],
    [leaveRows],
    [annRows],
  ] = await Promise.all([
    db.query<RowDataPacket[]>('SELECT * FROM intern_profiles WHERE id = ? LIMIT 1', ['default-intern']),
    db.query<RowDataPacket[]>('SELECT * FROM daily_logs ORDER BY log_date ASC'),
    db.query<RowDataPacket[]>('SELECT * FROM log_attachments ORDER BY created_at ASC'),
    db.query<RowDataPacket[]>('SELECT * FROM daily_guides ORDER BY updated_at DESC'),
    db.query<RowDataPacket[]>('SELECT * FROM reference_documents ORDER BY updated_at DESC'),
    db.query<RowDataPacket[]>('SELECT * FROM notifications ORDER BY date DESC'),
    db.query<RowDataPacket[]>('SELECT * FROM log_comments ORDER BY created_at ASC'),
    db.query<RowDataPacket[]>('SELECT * FROM log_revisions ORDER BY created_at ASC'),
    db.query<RowDataPacket[]>('SELECT * FROM attendance ORDER BY attendance_date ASC'),
    db.query<RowDataPacket[]>('SELECT * FROM leave_requests ORDER BY created_at DESC'),
    db.query<RowDataPacket[]>('SELECT * FROM announcements ORDER BY date DESC'),
  ])

  const pRow = profileRows[0]
  const profile: InternProfile = pRow
    ? {
        namaLengkap: String(pRow.nama_lengkap),
        nimInstansi: String(pRow.nim_instansi),
        divisiPosisi: String(pRow.divisi_posisi),
        namaPembimbing: String(pRow.nama_pembimbing),
        whatsapp: String(pRow.whatsapp),
        startDate: String(pRow.start_date),
        endDate: String(pRow.end_date),
        finalReportDeadline: String(pRow.final_report_deadline || '') || undefined,
        evaluationDeadline: String(pRow.evaluation_deadline || '') || undefined,
        scheduleNotes: String(pRow.schedule_notes ?? ''),
      }
    : seed.profile

  const attachmentsByLogId = new Map<string, Attachment[]>()
  for (const r of attRows) {
    const logId = String(r.log_id)
    const list = attachmentsByLogId.get(logId) ?? []
    const rawKind = String(r.kind)
    list.push({
      id: String(r.id),
      kind: rawKind === 'bukti' ? 'bukti' : 'pendukung',
      source: String(r.source) === 'camera' ? 'camera' : 'upload',
      name: String(r.name),
      mime: String(r.mime),
      dataUrl: String(r.data_url ?? ''),
      createdAt: String(r.created_at),
    })
    attachmentsByLogId.set(logId, list)
  }

  const logs: DailyLog[] = logRows.map((r) => ({
    id: String(r.id),
    date: String(r.log_date),
    month: Number(r.month) as InternshipMonth,
    week: Number(r.week),
    aktivitas: String(r.aktivitas ?? ''),
    hasil: String(r.hasil ?? ''),
    kendalaSolusi: String(r.kendala_solusi ?? ''),
    jamKerja: String(r.jam_kerja ?? ''),
    status: String(r.status) as LogStatus,
    checklist: safeJsonParse<ChecklistItem[]>(r.checklist_json, []),
    feedback: String(r.feedback ?? ''),
    attachments: attachmentsByLogId.get(String(r.id)) ?? [],
    signedConfirmed: Boolean(Number(r.signed_confirmed ?? 0)),
    updatedAt: String(r.updated_at),
  }))

  const guides: DailyGuide[] = guideRows.map((r) => ({
    id: String(r.id),
    month: Number(r.month) as InternshipMonth,
    scope: String(r.scope) as DailyGuide['scope'],
    scopeValue: String(r.scope_value ?? ''),
    title: String(r.title),
    instructions: String(r.instructions ?? ''),
    checklist: safeJsonParse<ChecklistItem[]>(r.checklist_json, []),
    attachmentName: String(r.attachment_name ?? ''),
    guideFile: safeJsonParse<GuideFile | null>(r.guide_file_json, null),
    updatedAt: String(r.updated_at),
  }))

  const documents: ReferenceDocument[] = docRows.map((r) => {
    const rawMonth = String(r.month_scope)
    const month: DocumentMonthScope = rawMonth === 'Semua' ? 'Semua' : (Number(rawMonth) as InternshipMonth)
    return {
      id: String(r.id),
      title: String(r.title),
      category: String(r.category) as DocumentCategory,
      month,
      description: String(r.description ?? ''),
      content: String(r.content ?? ''),
      fileName: String(r.file_name ?? ''),
      file: safeJsonParse<GuideFile | null>(r.file_json, null),
      updatedAt: String(r.updated_at),
    }
  })

  const notifications: AppNotification[] = notifRows.map(mapNotificationRow)

  const logComments: LogComment[] = commentRows.map((r) => ({
    id: String(r.id),
    logId: String(r.log_id),
    role: String(r.role) === 'pembimbing' ? 'pembimbing' : 'magang',
    author: String(r.author ?? ''),
    body: String(r.body ?? ''),
    createdAt: String(r.created_at),
  }))

  const logRevisions: LogRevision[] = revisionRows.map((r) => ({
    id: String(r.id),
    logId: String(r.log_id),
    date: String(r.log_date),
    fromStatus: String(r.from_status) as LogRevision['fromStatus'],
    toStatus: String(r.to_status) as LogRevision['toStatus'],
    before: safeJsonParse<LogRevisionSnapshot>(r.before_json, {
      aktivitas: '',
      hasil: '',
      kendalaSolusi: '',
      jamKerja: '',
      feedback: '',
    }),
    note: String(r.note ?? ''),
    actorRole: String(r.actor_role) === 'pembimbing' ? 'pembimbing' : 'magang',
    actorName: String(r.actor_name ?? ''),
    createdAt: String(r.created_at),
  }))

  const attendance: Attendance[] = attendanceRows.map((r) => ({
    date: String(r.attendance_date),
    checkIn: String(r.check_in ?? ''),
    checkOut: String(r.check_out ?? ''),
    note: String(r.note ?? ''),
    lat: r.lat === null || r.lat === undefined ? null : Number(r.lat),
    lng: r.lng === null || r.lng === undefined ? null : Number(r.lng),
    updatedAt: String(r.updated_at),
  }))

  const leaveRequests: LeaveRequest[] = leaveRows.map((r) => {
    const status = String(r.status ?? 'Diajukan')
    return {
      id: String(r.id),
      startDate: String(r.start_date),
      endDate: String(r.end_date),
      type: (String(r.type) === 'sakit' || String(r.type) === 'cuti' ? String(r.type) : 'izin') as LeaveType,
      reason: String(r.reason ?? ''),
      status: (status === 'Disetujui' || status === 'Ditolak' ? status : 'Diajukan') as LeaveStatus,
      attachment: safeJsonParse<GuideFile | null>(r.attachment_json, null),
      reviewNote: String(r.review_note ?? ''),
      reviewedAt: String(r.reviewed_at ?? ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }
  })

  const announcements: Announcement[] = annRows.map((r) => ({
    id: String(r.id),
    title: String(r.title),
    body: String(r.body ?? ''),
    date: String(r.date),
  }))

  return {
    profile,
    logs,
    guides,
    documents,
    notifications,
    logComments,
    logRevisions,
    attendance,
    leaveRequests,
    announcements,
    bootstrapDate: seed.bootstrapDate,
  }
}

export function mapNotificationRow(r: RowDataPacket): AppNotification {
  return {
    id: String(r.id),
    type: String(r.type) as NotificationType,
    title: String(r.title),
    body: String(r.body ?? ''),
    date: String(r.date),
    read: Boolean(Number(r.is_read)),
    readByRoles: safeJsonParse<Role[]>(r.read_by_json, Boolean(Number(r.is_read)) ? ['magang', 'pembimbing'] : []),
    target: safeJsonParse<NotificationTarget>(r.target_json, { type: 'all' }),
  }
}

export function mapEvaluationTemplateRow(r: RowDataPacket): EvaluationTemplate {
  return {
    id: String(r.id),
    title: String(r.title),
    notes: String(r.notes ?? ''),
    fileName: String(r.file_name ?? ''),
    mimeType: String(r.mime_type ?? ''),
    hasFile: Boolean(String(r.file_data ?? '')),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }
}

export function mapEvaluationRow(r: RowDataPacket, includeDataUrl = false): PerformanceEvaluation {
  const rawDocUrl = String(r.document_data_url ?? '')
  const rawSubmittedUrl = String(r.submitted_file_data ?? '')
  return {
    id: String(r.id),
    internName: String(r.intern_name),
    internNim: String(r.intern_nim ?? ''),
    companyName: String(r.company_name),
    periodLabel: String(r.period_label),
    scores: normalizeEvaluationScores(safeJsonParse<Partial<EvaluationScores>>(r.scores_json, {})),
    finalScore: Number(r.final_score ?? 0),
    predicate: String(r.predicate ?? ''),
    notes: String(r.notes ?? ''),
    status: String(r.status) === 'Final' ? ('Final' as EvaluationStatus) : ('Draft' as EvaluationStatus),
    documentName: String(r.document_name ?? ''),
    documentMime: String(r.document_mime ?? ''),
    documentDataUrl: includeDataUrl ? rawDocUrl : '',
    hasDocument: Boolean(rawDocUrl),
    submittedFileName: String(r.submitted_file_name ?? ''),
    submittedMimeType: String(r.submitted_mime_type ?? ''),
    hasSubmittedDocument: Boolean(rawSubmittedUrl),
    submittedConfirmed: Boolean(Number(r.submitted_confirmed ?? 0)),
    submittedAt: String(r.submitted_at ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }
}

export function mapFinalReportRow(r: RowDataPacket): FinalReportSubmission {
  const rawStatus = String(r.status ?? 'Menunggu Review')
  const status: FinalReportStatus =
    rawStatus === 'Disetujui' || rawStatus === 'Perlu Revisi' ? rawStatus : 'Menunggu Review'
  return {
    id: String(r.id),
    internName: String(r.intern_name),
    internNim: String(r.intern_nim ?? ''),
    title: String(r.title),
    summary: String(r.summary ?? ''),
    fileName: String(r.file_name ?? ''),
    mimeType: String(r.mime_type ?? ''),
    hasFile: Boolean(String(r.file_data ?? '')),
    status,
    supervisorFeedback: String(r.supervisor_feedback ?? ''),
    submittedAt: String(r.submitted_at ?? ''),
    reviewedAt: String(r.reviewed_at ?? ''),
    updatedAt: String(r.updated_at ?? ''),
  }
}

export async function resetTidbDatabase(): Promise<void> {
  const db = await ensureTidbReady()
  await db.query('DELETE FROM log_attachments')
  await db.query('DELETE FROM daily_logs')
  await db.query('DELETE FROM daily_guides')
  await db.query('DELETE FROM reference_documents')
  await db.query('DELETE FROM notifications')
  await db.query('DELETE FROM log_comments')
  await db.query('DELETE FROM log_revisions')
  await db.query('DELETE FROM attendance')
  await db.query('DELETE FROM leave_requests')
  await db.query('DELETE FROM announcements')
  await db.query('DELETE FROM intern_profiles')
  await seedTidbDatabase(db)
}
