import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// The coordinator persists its roster under $DSH_HOME. Point it at a throwaway
// home so a test run never reads or writes the developer's real Leader roster.
process.env.DSH_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'mimir-test-'))
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Coordinator,
  applySessionPermission,
  attachSessionToWorkspace,
  permissionLabel,
  resolveTutorPermission,
  tutorConfigPath,
} from '../coordinator.js'

/** Let queued promise continuations run. */
const tick = () => new Promise((resolve) => setImmediate(resolve))

test('shared write lease is granted in application order', async () => {
  const coordinator = new Coordinator()
  const first = await coordinator.acquire('session-a')
  assert.equal(first.sessionId, 'session-a')

  const order = []
  const second = coordinator.acquire('session-b').then((lease) => {
    order.push(lease.sessionId)
    return lease
  })
  const third = coordinator.acquire('session-c').then((lease) => {
    order.push(lease.sessionId)
    return lease
  })

  await tick()
  assert.deepEqual(order, [], 'B and C must wait while A holds the lease')
  assert.equal(coordinator.snapshot().queue.length, 2)
  assert.deepEqual(
    coordinator.snapshot().queue.map((entry) => entry.sessionId),
    ['session-b', 'session-c'],
  )

  coordinator.release(first.leaseId, 'session-a')
  await tick()
  assert.deepEqual(order, ['session-b'])

  const leaseB = await second
  coordinator.release(leaseB.leaseId, 'session-b')
  await tick()
  assert.deepEqual(order, ['session-b', 'session-c'])

  const leaseC = await third
  assert.equal(leaseC.sessionId, 'session-c')
  assert.equal(coordinator.snapshot().holder?.sessionId, 'session-c')
})

test('one session cannot release another session lease', async () => {
  const coordinator = new Coordinator()
  const lease = await coordinator.acquire('session-a')
  assert.throws(() => coordinator.release(lease.leaseId, 'session-b'), /另一个会话/)
  assert.equal(coordinator.snapshot().holder?.sessionId, 'session-a')
  coordinator.release(lease.leaseId, 'session-a')
})

test('acquire is idempotent inside one session', async () => {
  const coordinator = new Coordinator()
  const first = await coordinator.acquire('session-a')
  const second = await coordinator.acquire('session-a')
  assert.equal(second.leaseId, first.leaseId)
  assert.equal(second.alreadyHeld, true)
  coordinator.release(first.leaseId, 'session-a')
})

test('aborted application leaves the queue', async () => {
  const coordinator = new Coordinator()
  const leaseA = await coordinator.acquire('session-a')
  const controller = new AbortController()
  const waiting = coordinator.acquire('session-b', {}, controller.signal)
  await tick()
  assert.equal(coordinator.snapshot().queue.length, 1)
  controller.abort()
  await assert.rejects(waiting, /取消/)
  assert.equal(coordinator.snapshot().queue.length, 0)
  coordinator.release(leaseA.leaseId, 'session-a')
})

test('releaseAllForSession cleans the holder and one session waiters', async () => {
  const coordinator = new Coordinator()
  const leaseA = await coordinator.acquire('session-a')
  const waitingB = coordinator.acquire('session-b')
  const waitingC = coordinator.acquire('session-c')
  await tick()
  assert.equal(coordinator.snapshot().queue.length, 2)

  const cancelled = coordinator.releaseAllForSession('session-b', 'test')
  assert.equal(cancelled.released, 0)
  assert.equal(cancelled.cancelled, 1)
  assert.equal(coordinator.snapshot().holder?.sessionId, 'session-a')

  const released = coordinator.releaseAllForSession('session-a', 'test')
  assert.equal(released.released, 1)
  assert.equal(coordinator.snapshot().holder?.sessionId, 'session-c')

  const leaseC = await waitingC
  await assert.rejects(waitingB, /取消/)
  coordinator.release(leaseC.leaseId, 'session-c')
})

test('workspace attach registers the Session when a workspace owns the directory', async () => {
  const attached = []
  const ctx = {
    get(name) {
      if (name !== 'workspaceRegistry') return undefined
      return {
        async resolveByPath(directory) {
          return directory === '/vault' ? { attachSession: async (id) => { attached.push(id) } } : undefined
        },
      }
    },
  }
  assert.equal(await attachSessionToWorkspace(ctx, 'session-a', '/vault'), true)
  assert.deepEqual(attached, ['session-a'])
  assert.equal(await attachSessionToWorkspace(ctx, 'session-b', '/elsewhere'), false)
})

test('workspace attach is a no-op without the service or a directory', async () => {
  assert.equal(await attachSessionToWorkspace({}, 'session-a', '/vault'), false)
  assert.equal(await attachSessionToWorkspace({ get: () => undefined }, 'session-a', '/vault'), false)
  assert.equal(await attachSessionToWorkspace({ get: () => undefined }, 'session-a', undefined), false)
})

test('workspace attach swallows registry failures', async () => {
  const ctx = {
    get() {
      return {
        resolveByPath() {
          throw new Error('workspace storage is read-only')
        },
      }
    },
  }
  assert.equal(await attachSessionToWorkspace(ctx, 'session-a', '/vault'), false)
})

test('tutor permission resolves aliases, config, and the environment override', () => {
  const saved = process.env.MIMIR_TUTOR_PERMISSION
  try {
    delete process.env.MIMIR_TUTOR_PERMISSION
    assert.equal(resolveTutorPermission(undefined), 'workspace-write')
    assert.equal(resolveTutorPermission('workspace'), 'workspace-write')
    assert.equal(resolveTutorPermission('工作区'), 'workspace-write')
    assert.equal(resolveTutorPermission('自动授权'), 'auto')
    assert.equal(resolveTutorPermission('auto'), 'auto')
    assert.equal(resolveTutorPermission('my-custom-preset'), 'my-custom-preset')

    process.env.MIMIR_TUTOR_PERMISSION = 'auto'
    assert.equal(resolveTutorPermission('workspace-write'), 'auto')
  } finally {
    if (saved === undefined) delete process.env.MIMIR_TUTOR_PERMISSION
    else process.env.MIMIR_TUTOR_PERMISSION = saved
  }
})

test('permission labels are user facing', () => {
  assert.equal(permissionLabel('auto'), '自动授权')
  assert.equal(permissionLabel('workspace-write'), '工作区内修改')
  assert.equal(permissionLabel('danger-full-access'), '完全访问')
  assert.equal(permissionLabel('custom'), 'custom')
})

test('applying a permission preset reports the effective preset', () => {
  const applied = []
  const session = { id: 'session-a' }
  const ctx = {
    get(name) {
      if (name !== 'permissionPresets') return undefined
      return {
        set(subject, preset) { applied.push([subject.id, preset]) },
        current() { return applied.at(-1)?.[1] },
      }
    },
  }
  assert.equal(applySessionPermission(ctx, session, 'auto'), 'auto')
  assert.deepEqual(applied, [['session-a', 'auto']])
})

test('permission application leaves an unavailable service or preset alone', () => {
  const session = { id: 'session-a' }
  assert.equal(applySessionPermission({}, session, 'auto'), undefined)
  const ctx = {
    get() {
      return { set() { throw new Error('permission: unknown preset "auto"') } }
    },
  }
  assert.equal(applySessionPermission(ctx, session, 'auto'), undefined)
})

test('the settings file is re-read on every call and beats the row config', () => {
  const saved = process.env.MIMIR_TUTOR_PERMISSION
  const savedFile = tutorConfigPath()
  let original
  try {
    delete process.env.MIMIR_TUTOR_PERMISSION
    try { original = fs.readFileSync(savedFile, 'utf8') } catch { original = undefined }
    fs.mkdirSync(path.dirname(savedFile), { recursive: true })
    fs.writeFileSync(savedFile, JSON.stringify({ tutorPermission: '自动授权' }))
    assert.equal(resolveTutorPermission('workspace-write'), 'auto')

    // An edit applies on the next call, without a restart.
    fs.writeFileSync(savedFile, JSON.stringify({ tutorPermission: 'workspace-write' }))
    assert.equal(resolveTutorPermission('auto'), 'workspace-write')

    // A malformed file falls back to the row config.
    fs.writeFileSync(savedFile, '{ not json')
    assert.equal(resolveTutorPermission('auto'), 'auto')

    // The environment still wins for one run.
    process.env.MIMIR_TUTOR_PERMISSION = 'auto'
    assert.equal(resolveTutorPermission('workspace-write'), 'auto')
  } finally {
    if (saved === undefined) delete process.env.MIMIR_TUTOR_PERMISSION
    else process.env.MIMIR_TUTOR_PERMISSION = saved
    try {
      if (original === undefined) fs.rmSync(savedFile, { force: true })
      else fs.writeFileSync(savedFile, original)
    } catch { /* the temp home is disposable */ }
  }
})
