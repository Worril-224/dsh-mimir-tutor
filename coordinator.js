/**
 * Process-wide state for the Mimir Leader mode.
 *
 * Two jobs live here, both deliberately dependency-free so every preset can
 * import the same module without resolving a harness package:
 *
 * 1. A **roster** of tutor Sessions owned by each Leader Session. The Leader
 *    opens them, writes their first message, and later lists, messages, or
 *    reads them.
 * 2. A **shared-write lease**: one global FIFO lock over the vault files that
 *    more than one tutor may want to touch (learning list, learner profile,
 *    glossary, reading list, review queue, learning index). A tutor calls
 *    `mimir_shared_lock acquire`, gets the lease only when every earlier
 *    applicant has released, reads and writes while holding it, then releases.
 *    The lock is granted in application order, which is the ordering the
 *    Leader promises.
 *
 * The module is imported by `leader-tool.js` and `shared-lock-tool.js`. Those
 * live in different preset scopes, so the instance is anchored on
 * `globalThis` under a registry Symbol: even if the package is resolved twice
 * (or a preset revision is mounted more than once), both tools still see the
 * same roster and the same queue.
 *
 * @module dsh-mimir-tutor/coordinator
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** A lease held longer than this is force-released so one stalled tutor cannot wedge the queue. */
export const LEASE_TTL_MS = 180_000

/** First-line marker the Leader writes into every tutor's opening message. */
export const LEADER_OPENING_MARKER = '[Mimir · Leader → 导师]'

/** Registry key on `globalThis`; `Symbol.for` survives duplicate module instances. */
const COORDINATOR_KEY = Symbol.for('dsh-mimir-tutor.leader-coordinator')

/** Version of the on-disk roster shape. */
const ROSTER_VERSION = 1

/**
 * Absolute path of the durable roster.
 *
 * The roster must survive a Host restart or every tutor Session becomes an
 * orphan that no Leader can list, message, or read again. `DSH_HOME` is the
 * harness home; the fallback matches a default install.
 * @returns {string} the roster file path.
 */
function rosterPath() {
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh')
  return path.join(home, 'storages', 'mimir-tutor', 'leaders.json')
}

/**
 * Return the process-wide coordinator, creating it on first use.
 * @returns {Coordinator} the shared instance.
 */
export function getCoordinator() {
  const existing = globalThis[COORDINATOR_KEY]
  if (existing !== undefined) return existing
  const created = new Coordinator()
  globalThis[COORDINATOR_KEY] = created
  return created
}

/**
 * Attach one Session to the Workspace that owns its directory.
 *
 * `ctx.agents.create()` writes the Session only. Workspace membership is a
 * separate registration that the Host performs at its own creation entry
 * points; without it the Session shows up under "未分组". The registry is read
 * lazily through `ctx.get()` because it is optional: a deployment without
 * workspaces (headless, ACP) must keep loading this plugin.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {string} sessionId - Session to register.
 * @param {string | undefined} cwd - directory the Session owns.
 * @returns {Promise<boolean>} whether a Workspace accepted the Session.
 */
export async function attachSessionToWorkspace(ctx, sessionId, cwd) {
  try {
    if (cwd === undefined || typeof ctx.get !== 'function') return false
    const registry = ctx.get('workspaceRegistry')
    if (registry === undefined || typeof registry.resolveByPath !== 'function') return false
    const workspace = await registry.resolveByPath(cwd)
    if (workspace === undefined || typeof workspace.attachSession !== 'function') return false
    await workspace.attachSession(sessionId)
    return true
  } catch {
    // Grouping is a convenience; failing it must not abort opening a module.
    return false
  }
}

/**
 * Absolute path of the plugin's own settings file.
 *
 * The two tool rows live inside each preset's nested `plugins` list, so a
 * profile-level patch cannot target them by id. The file gives the learner one
 * stable place to change behaviour without editing a preset tree.
 * @returns {string} path to `config.json` under the plugin's storage directory.
 */
export function tutorConfigPath() {
  const home = process.env.DSH_HOME ?? path.join(os.homedir(), '.dsh')
  return path.join(home, 'storages', 'mimir-tutor', 'config.json')
}

/**
 * Read `tutorPermission` from the plugin settings file, re-read on every call
 * so an edit applies to the next Session without restarting the Host.
 * @returns {string} the configured value, or an empty string when absent.
 */
function permissionFromFile() {
  try {
    const parsed = JSON.parse(fs.readFileSync(tutorConfigPath(), 'utf8'))
    if (parsed === null || typeof parsed !== 'object') return ''
    const value = parsed.tutorPermission
    return typeof value === 'string' ? value.trim() : ''
  } catch {
    // A missing or malformed file means "not configured".
    return ''
  }
}

/** Permission preset for a newly opened tutor Session when nothing overrides it. */
export const DEFAULT_TUTOR_PERMISSION = 'workspace-write'

/** Spoken and document spellings a caller may use for the two common presets. */
const PERMISSION_ALIASES = new Map([
  ['auto', 'auto'],
  ['自动', 'auto'],
  ['自动授权', 'auto'],
  ['workspace', 'workspace-write'],
  ['workspace-write', 'workspace-write'],
  ['工作区', 'workspace-write'],
  ['工作区内修改', 'workspace-write'],
  ['danger-full-access', 'danger-full-access'],
  ['完全访问', 'danger-full-access'],
])

/**
 * Resolve the permission preset a new tutor Session should start with.
 *
 * `MIMIR_TUTOR_PERMISSION` overrides everything for one run;
 * `$DSH_HOME/storages/mimir-tutor/config.json` (`{"tutorPermission":"auto"}`)
 * is the editable default; the plugin row's `config.tutorPermission` is the
 * shipped fallback. Unknown spellings are passed through, and the permission
 * service decides whether they exist.
 * @param {unknown} configured - `config.tutorPermission` from the plugin row.
 * @returns {string} the preset name to request.
 */
export function resolveTutorPermission(configured) {
  const fromConfig = typeof configured === 'string' ? configured.trim() : ''
  const fromEnv = typeof process.env.MIMIR_TUTOR_PERMISSION === 'string'
    ? process.env.MIMIR_TUTOR_PERMISSION.trim()
    : ''
  // Precedence: environment (transient override) → settings file (the place
  // meant for editing) → the bundle row's shipped default.
  const requested = fromEnv !== '' ? fromEnv : (permissionFromFile() || fromConfig)
  if (requested === '') return DEFAULT_TUTOR_PERMISSION
  return PERMISSION_ALIASES.get(requested) ?? requested
}

/**
 * Apply one permission preset to a freshly created Session.
 *
 * The service is optional and read lazily: a deployment without permission
 * presets keeps its composed defaults. An unknown preset, or Auto without its
 * integration mounted, leaves the Session untouched.
 * @param {import('@deepseek-ai/cordis').Context} ctx - plugin context.
 * @param {object} session - the created Session.
 * @param {string} name - preset to select.
 * @returns {string | undefined} the effective preset, or undefined when unchanged.
 */
export function applySessionPermission(ctx, session, name) {
  try {
    if (typeof ctx.get !== 'function') return undefined
    const permissions = ctx.get('permissionPresets')
    if (permissions === undefined || typeof permissions.set !== 'function') return undefined
    permissions.set(session, name)
    return typeof permissions.current === 'function' ? permissions.current(session) : name
  } catch {
    // An unavailable preset must not fail the tool call that opened the Session.
    return undefined
  }
}

/** Human-readable label for one permission preset. */
export function permissionLabel(name) {
  if (name === 'auto') return '自动授权'
  if (name === 'workspace-write') return '工作区内修改'
  if (name === 'danger-full-access') return '完全访问'
  return name
}

/** Error used when a queued acquire is cancelled before it is granted. */
function cancelledError() {
  return new Error('共享写锁申请已取消；当前没有获得写锁，也没有写入任何文件。')
}

/**
 * Roster + FIFO write-lease coordinator.
 */
export class Coordinator {
  constructor() {
    /** @type {Map<string, Map<string, object>>} leader session id -> tutor records */
    this.leaders = new Map()
    /** @type {object[]} requests waiting for the lease, oldest first */
    this.queue = []
    /** @type {object | null} the current lease */
    this.holder = null
    this.nextRequestId = 1
    this.nextLeaseId = 1
    /** @type {boolean} whether the durable roster has been read once */
    this.loaded = false
  }

  /**
   * Read the durable roster once per process.
   *
   * A missing or malformed file is not an error: the first run has none, and a
   * damaged roster must not stop the Leader from opening new Sessions.
   */
  ensureLoaded() {
    if (this.loaded) return
    this.loaded = true
    let parsed
    try {
      parsed = JSON.parse(fs.readFileSync(rosterPath(), 'utf8'))
    } catch {
      return
    }
    if (parsed === null || typeof parsed !== 'object' || parsed.version !== ROSTER_VERSION) return
    const leaders = parsed.leaders
    if (leaders === null || typeof leaders !== 'object') return
    for (const [leaderSessionId, records] of Object.entries(leaders)) {
      if (!Array.isArray(records)) continue
      const roster = new Map()
      for (const record of records) {
        if (record === null || typeof record !== 'object') continue
        if (typeof record.sessionId !== 'string' || record.sessionId === '') continue
        roster.set(record.sessionId, {
          leaderSessionId,
          sessionId: record.sessionId,
          title: typeof record.title === 'string' && record.title !== '' ? record.title : record.sessionId,
          opening: typeof record.opening === 'string' ? record.opening : undefined,
          createdAt: typeof record.createdAt === 'number' ? record.createdAt : Date.now(),
        })
      }
      if (roster.size > 0) this.leaders.set(leaderSessionId, roster)
    }
  }

  /**
   * Persist the roster. Best-effort by design: a read-only home directory must
   * not turn a successful Session opening into a failed tool call.
   */
  saveRoster() {
    if (!this.loaded) return
    const leaders = {}
    for (const [leaderSessionId, roster] of this.leaders) {
      leaders[leaderSessionId] = [...roster.values()]
    }
    try {
      const file = rosterPath()
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `${JSON.stringify({ version: ROSTER_VERSION, leaders }, null, 2)}\n`)
    } catch {
      // The in-memory roster still serves this process.
    }
  }

  /**
   * Remember a tutor Session opened by a Leader.
   * @param {string} leaderSessionId - the Leader's Session id.
   * @param {{ sessionId: string, title: string, opening?: string, createdAt?: number }} record - tutor facts.
   * @returns {object} the stored record.
   */
  registerMentor(leaderSessionId, record) {
    this.ensureLoaded()
    let roster = this.leaders.get(leaderSessionId)
    if (roster === undefined) {
      roster = new Map()
      this.leaders.set(leaderSessionId, roster)
    }
    const stored = {
      leaderSessionId,
      title: record.title,
      opening: record.opening,
      createdAt: record.createdAt ?? Date.now(),
      sessionId: record.sessionId,
    }
    roster.set(stored.sessionId, stored)
    this.saveRoster()
    return stored
  }

  /**
   * List the tutor Sessions one Leader opened, oldest first.
   * @param {string} leaderSessionId - the Leader's Session id.
   * @returns {object[]} tutor records.
   */
  mentorsOf(leaderSessionId) {
    this.ensureLoaded()
    const roster = this.leaders.get(leaderSessionId)
    if (roster === undefined) return []
    return [...roster.values()].sort((left, right) => left.createdAt - right.createdAt)
  }

  /**
   * Find a tutor record anywhere in this process.
   * @param {string} sessionId - the tutor Session id.
   * @returns {object | undefined} the record, when this process opened it.
   */
  findMentor(sessionId) {
    this.ensureLoaded()
    for (const roster of this.leaders.values()) {
      const found = roster.get(sessionId)
      if (found !== undefined) return found
    }
    return undefined
  }

  /**
   * Which Leader owns a tutor Session.
   * @param {string} sessionId - the tutor Session id.
   * @returns {string | undefined} the owning Leader Session id.
   */
  leaderOf(sessionId) {
    return this.findMentor(sessionId)?.leaderSessionId
  }

  /**
   * Apply for the shared-write lease. Resolves only when this Session is at the
   * front of the queue and the previous holder has released, so the caller may
   * read-modify-write immediately after it resolves.
   * @param {string} sessionId - the applying Session.
   * @param {{ leaderSessionId?: string, files?: string[], ttlMs?: number }} [options] - owning Leader, intended files for display, and an optional lease lifetime.
   * @param {AbortSignal} [signal] - cancels the application while it waits.
   * @returns {Promise<object>} the granted lease view.
   */
  acquire(sessionId, options = {}, signal) {
    // Idempotent inside one Session: a second acquire is not a deadlock.
    if (this.holder !== null && this.holder.sessionId === sessionId) {
      return Promise.resolve(this.leaseView(this.holder, true))
    }
    const pending = this.queue.find((entry) => entry.sessionId === sessionId)
    if (pending !== undefined) return pending.promise

    const entry = {
      id: this.nextRequestId++,
      sessionId,
      leaderSessionId: options.leaderSessionId,
      files: normaliseFiles(options.files),
      ttlMs: typeof options.ttlMs === 'number' && options.ttlMs > 0 ? options.ttlMs : undefined,
      enqueuedAt: Date.now(),
      resolve: undefined,
      reject: undefined,
      cleanup: undefined,
      promise: undefined,
    }
    entry.promise = new Promise((resolve, reject) => {
      entry.resolve = resolve
      entry.reject = reject
    })
    // The tool invocation still receives the rejection; this branch only stops
    // an abandoned waiter (turn cancelled, executor gone) from becoming an
    // unhandled rejection in the Host process.
    entry.promise.catch(() => {})

    if (signal !== undefined) {
      if (signal.aborted) {
        entry.reject(cancelledError())
        return entry.promise
      }
      const onAbort = () => this.cancel(entry)
      entry.cleanup = () => signal.removeEventListener('abort', onAbort)
      signal.addEventListener('abort', onAbort, { once: true })
    }

    this.queue.push(entry)
    this.pump()
    return entry.promise
  }

  /**
   * Remove one waiting application.
   * @param {object} entry - the queued request.
   */
  cancel(entry) {
    const index = this.queue.indexOf(entry)
    if (index >= 0) this.queue.splice(index, 1)
    if (entry.cleanup !== undefined) entry.cleanup()
    entry.cleanup = undefined
    entry.reject(cancelledError())
  }

  /**
   * Grant the lease to the next applicant, when it is free.
   */
  pump() {
    if (this.holder !== null || this.queue.length === 0) return
    const entry = this.queue.shift()
    if (entry.cleanup !== undefined) entry.cleanup()
    entry.cleanup = undefined

    const lease = {
      id: `lease-${this.nextLeaseId++}`,
      sessionId: entry.sessionId,
      leaderSessionId: entry.leaderSessionId,
      files: entry.files,
      acquiredAt: Date.now(),
      timer: undefined,
    }
    lease.timer = setTimeout(() => {
      if (this.holder !== lease) return
      this.holder = null
      this.pump()
    }, entry.ttlMs ?? LEASE_TTL_MS)
    // Do not keep the process alive only for a lease timeout.
    if (typeof lease.timer.unref === 'function') lease.timer.unref()

    this.holder = lease
    entry.resolve(this.leaseView(lease, false))
  }

  /**
   * Shape one lease for the model.
   * @param {object} lease - the held lease.
   * @param {boolean} alreadyHeld - whether the caller already held it.
   * @returns {object} a detached view.
   */
  leaseView(lease, alreadyHeld) {
    return {
      leaseId: lease.id,
      sessionId: lease.sessionId,
      files: [...lease.files],
      alreadyHeld,
      queueLength: this.queue.length,
      note: alreadyHeld
        ? `本会话已经持有共享写锁 ${lease.id}；直接写，写完调用 action=release。`
        : `已获得共享写锁 ${lease.id}；现在可以写共享文件，写完立即调用 action=release。`,
    }
  }

  /**
   * Release a lease. Without `force`, the lease id and/or owning Session must
   * match, so one tutor cannot release another's write window by accident.
   * @param {string | undefined} leaseId - the lease to release; omit to release the caller's own.
   * @param {string | undefined} sessionId - the calling Session.
   * @param {{ force?: boolean }} [options] - Leader override.
   * @returns {{ released: boolean, note: string }} outcome.
   */
  release(leaseId, sessionId, options = {}) {
    const lease = this.holder
    if (lease === null) {
      return { released: false, note: '当前没有导师持有共享写锁，无需释放。' }
    }
    if (options.force !== true) {
      if (sessionId !== undefined && lease.sessionId !== sessionId) {
        throw new Error(`共享写锁 ${lease.id} 正由另一个会话持有，不能由本会话释放。`)
      }
      if (leaseId !== undefined && lease.id !== leaseId) {
        throw new Error(`给定的 lease_id=${leaseId} 与当前写锁 ${lease.id} 不一致。`)
      }
    }
    return this.releaseHolder(lease, `已释放共享写锁 ${lease.id}`)
  }

  /**
   * Drop the current holder and immediately grant the next applicant.
   * @param {object} lease - the lease to drop.
   * @param {string} note - model-facing explanation.
   * @returns {{ released: boolean, note: string }} outcome.
   */
  releaseHolder(lease, note) {
    if (lease.timer !== undefined) clearTimeout(lease.timer)
    this.holder = null
    this.pump()
    const next = this.holder === null
      ? ''
      : ` 下一个申请（${this.holder.sessionId}）已按顺序获得写锁。`
    return { released: true, note: `${note}。${next}`.trim() }
  }

  /**
   * Release a Session's lease and discard its waiting applications. Called
   * when that Session goes idle, is stopped, or is disposed, so a forgotten
   * release cannot wedge the queue.
   * @param {string} sessionId - the Session to clean up.
   * @param {string} reason - why the cleanup ran, for the rejected waiters.
   * @returns {{ released: number, cancelled: number }} counts.
   */
  releaseAllForSession(sessionId, reason = '会话结束') {
    let cancelled = 0
    for (const entry of [...this.queue]) {
      if (entry.sessionId !== sessionId) continue
      const index = this.queue.indexOf(entry)
      if (index >= 0) this.queue.splice(index, 1)
      if (entry.cleanup !== undefined) entry.cleanup()
      entry.cleanup = undefined
      entry.reject(new Error(`共享写锁申请已取消：${reason}。`))
      cancelled += 1
    }
    let released = 0
    if (this.holder !== null && this.holder.sessionId === sessionId) {
      this.releaseHolder(this.holder, `共享写锁因${reason}自动释放`)
      released = 1
    }
    return { released, cancelled }
  }

  /**
   * Snapshot the lock for display.
   * @returns {{ holder: object | null, queue: object[] }} the current state.
   */
  snapshot() {
    const now = Date.now()
    return {
      holder: this.holder === null
        ? null
        : {
          leaseId: this.holder.id,
          sessionId: this.holder.sessionId,
          leaderSessionId: this.holder.leaderSessionId,
          files: [...this.holder.files],
          heldMs: now - this.holder.acquiredAt,
        },
      queue: this.queue.map((entry, index) => ({
        position: index + 1,
        sessionId: entry.sessionId,
        leaderSessionId: entry.leaderSessionId,
        files: [...entry.files],
        waitingMs: now - entry.enqueuedAt,
      })),
    }
  }
}

/**
 * Keep only non-empty strings from a model-supplied list.
 * @param {unknown} value - candidate list.
 * @returns {string[]} the cleaned list.
 */
function normaliseFiles(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => typeof item === 'string' && item.trim() !== '')
    .map((item) => item.trim())
    .slice(0, 20)
}
