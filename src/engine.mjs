import { parse } from 'acorn'

export const customers = [
  { name: 'Rahul', id: 'BK10293', req: 'REQ-01', time: '10:42:03', ref: 'TX-8821' },
  { name: 'Priya', id: 'BK10294', req: 'REQ-02', time: '10:42:04', ref: 'TX-8822' },
]
export const broken =
  'function book(seat, passenger) {\n  if (!db.available(seat)) return false\n\n  // Save a confirmed ticket\n  return db.insert(seat, passenger)\n}'
export const atomic =
  'function book(seat, passenger) {\n  // One atomic write with a unique seat constraint\n  return db.insertUnique(seat, passenger)\n}'
export const guarded =
  'function book(seat, passenger) {\n  if (!db.available(seat)) return false\n  return db.insertUnique(seat, passenger)\n}'
export const noisy =
  'function afterBooking(booked, passenger) {\n  // Runs after every attempt\n  notify(passenger)\n}'
export const quiet = 'function afterBooking(booked, passenger) {\n  if (booked) notify(passenger)\n}'
export const orders = ['AABB', 'ABAB', 'ABBA', 'BAAB', 'BABA', 'BBAA']
export const times = [
  '10:42:01.000',
  '10:42:02.016',
  '10:42:02.029',
  '10:42:03.041',
  '10:42:04.018',
  '10:42:04.072',
]

// Parse a deliberately small JavaScript grammar. No execution of arbitrary JS,
// property lookup on host objects, eval, dynamic import, or unbounded loops.
function compile(source, mail = false) {
  if (source.length > 3000) throw Error('Keep the patch below 3,000 characters.')
  const ast = parse(source, { ecmaVersion: 2022, locations: true })
  const fn = ast.body[0]
  const sig = mail ? 'afterBooking(booked, passenger)' : 'book(seat, passenger)'
  if (
    ast.body.length !== 1 ||
    fn?.type !== 'FunctionDeclaration' ||
    fn.async ||
    fn.generator ||
    fn.id.name !== sig.split('(')[0] ||
    fn.params.map((x) => x.name).join(', ') !== sig.split('(')[1].slice(0, -1)
  )
    throw Error('Keep the signature function ' + sig)
  const fail = (n, why) => {
    throw Error('Line ' + n.loc.start.line + ': ' + why)
  }
  function check(n) {
    if (!n) return
    switch (n.type) {
      case 'BlockStatement':
        return n.body.forEach(check)
      case 'ReturnStatement':
        return check(n.argument)
      case 'ExpressionStatement':
        return check(n.expression)
      case 'IfStatement':
        check(n.test)
        check(n.consequent)
        return check(n.alternate)
      case 'VariableDeclaration':
        if (n.kind !== 'const' || n.declarations.some((d) => d.id.type !== 'Identifier'))
          fail(n, 'Use const with a simple variable name.')
        return n.declarations.forEach((d) => check(d.init))
      case 'CallExpression': {
        const c = n.callee
        if (
          mail
            ? c.name !== 'notify' || n.arguments.length !== 1
            : c.type !== 'MemberExpression' ||
              c.computed ||
              c.object.name !== 'db' ||
              !['available', 'insert', 'insertUnique'].includes(c.property.name) ||
              n.arguments.length !== (c.property.name === 'available' ? 1 : 2)
        )
          fail(n, mail ? 'Use notify(passenger).' : 'Use the database functions in the reference.')
        return n.arguments.forEach(check)
      }
      case 'UnaryExpression':
        if (n.operator === '!') return check(n.argument)
        break
      case 'BinaryExpression':
      case 'LogicalExpression':
        if (['===', '!==', '&&', '||'].includes(n.operator)) {
          check(n.left)
          return check(n.right)
        }
        break
      case 'Literal':
        if (typeof n.value === 'boolean') return
        break
      case 'Identifier':
      case 'EmptyStatement':
        return
    }
    fail(n, 'Unsupported syntax. See the patch reference.')
  }
  check(fn.body)
  return function* execute(state, actor, booked) {
    const passenger = customers[actor].name
    const vars = new Map([['passenger', passenger], mail ? ['booked', booked] : ['seat', '12A']])
    let writing = false,
      checked = false,
      returned = false,
      answer
    function* run(n) {
      if (!n || returned) return
      switch (n.type) {
        case 'BlockStatement':
          for (const x of n.body) yield* run(x)
          break
        case 'ExpressionStatement':
          return yield* run(n.expression)
        case 'ReturnStatement':
          answer = yield* run(n.argument)
          returned = true
          break
        case 'VariableDeclaration':
          for (const d of n.declarations) {
            if (vars.has(d.id.name)) fail(n, 'Choose a new variable name.')
            vars.set(d.id.name, yield* run(d.init))
          }
          break
        case 'IfStatement':
          return yield* run((yield* run(n.test)) ? n.consequent : n.alternate)
        case 'Identifier':
          if (!vars.has(n.name)) fail(n, 'Unknown variable ' + n.name)
          return vars.get(n.name)
        case 'Literal':
          return n.value
        case 'UnaryExpression':
          return !(yield* run(n.argument))
        case 'BinaryExpression':
          return ((yield* run(n.left)) === (yield* run(n.right))) === (n.operator === '===')
        case 'LogicalExpression': {
          const lhs = yield* run(n.left)
          if (n.operator === '&&') return lhs && (yield* run(n.right))
          return lhs || (yield* run(n.right))
        }
        case 'CallExpression': {
          const args = []
          for (const arg of n.arguments) args.push(yield* run(arg))
          if (mail) {
            if (args[0] !== passenger) fail(n, 'Expected the passenger.')
            state.mail.push(actor)
            return
          }
          if (args[0] !== '12A') fail(n, 'Expected the seat.')
          const op = n.callee.property.name
          if (op === 'available') {
            if (writing) fail(n, 'Read before writing in this two-phase model.')
            checked = true
            return state.rows.length === 0
          }
          if (args[1] !== passenger) fail(n, 'Expected the passenger as argument two.')
          if (writing) fail(n, 'One write per booking attempt.')
          writing = true
          yield checked ? 'Read availability → free' : 'Queue atomic write'
          if (op === 'insertUnique' && state.rows.length) return false
          state.rows.push(actor)
          return true
        }
      }
    }
    yield* run(fn.body)
    if (!mail && !writing)
      yield checked && state.rows.length ? 'Read availability → taken' : 'No write queued'
    return answer
  }
}

export function simulate(patch = broken, notification = noisy) {
  const book = compile(patch),
    send = compile(notification, true)
  return orders.map((order) => {
    const state = { rows: [], mail: [] }
    const accepted = [false, false],
      seen = [false, false]
    const tasks = [book(state, 0), book(state, 1)]
    const events = []
    for (const letter of order) {
      const actor = letter === 'A' ? 0 : 1
      const prev = state.rows.length
      const step = tasks[actor].next()
      const write = seen[actor]
      if (write) {
        if (typeof step.value !== 'boolean') throw Error('book must return a boolean on every path.')
        accepted[actor] = step.value
        send(state, actor, step.value).next()
      }
      const changed = prev !== state.rows.length
      events.push({
        actor,
        write,
        changed,
        rows: [...state.rows],
        mail: [...state.mail],
        accepted: [...accepted],
        message: write
          ? changed
            ? 'INSERT confirmed → ' + customers[actor].id
            : step.value
              ? 'Accepted without a ticket'
              : 'Booking declined → seat taken'
          : String(step.value),
      })
      seen[actor] = true
    }
    const ok =
      state.rows.length === 1 && accepted.filter(Boolean).length === 1 && accepted[state.rows[0]]
    const emails = ok && state.mail.length === 1 && state.mail[0] === state.rows[0]
    return { order, ok, emails, events, ...state, accepted }
  })
}
