
import { $, api, me, onMe, refresh, store, toast } from './System.js'

const money = value => Number(value || 0).toLocaleString('en-US')

function renderLog(items = []) {
  const box = $('history')
  if (!box) return

  box.replaceChildren()

  if (!items.length) {
    const empty = document.createElement('p')
    empty.textContent = 'لا توجد عمليات حتى الآن'
    box.append(empty)
    return
  }

  items.forEach(item => {
    const row = document.createElement('div')
    row.className = 'history-item'

    const info = document.createElement('div')
    const title = document.createElement('b')
    const detail = document.createElement('small')
    const amount = document.createElement('strong')

    title.textContent = item.text || 'عملية بنكية'
    detail.textContent = item.detail || ''
    amount.textContent = (item.cost ? '-' : '') + money(item.cost || 0) + ' 🪙'

    info.append(title, detail)
    row.append(info, amount)
    box.append(row)
  })
}

function renderInbox(data = {}) {
  let panel = $('requests')

  if (!panel) {
    panel = document.createElement('section')
    panel.id = 'requests'
    panel.className = 'bank-panel'

    const history = $('history')
    if (history) history.before(panel)
    else document.querySelector('main')?.append(panel)
  }

  panel.replaceChildren()

  const heading = document.createElement('h2')
  heading.textContent = 'طلبات البنك'
  panel.append(heading)

  const swaps = data.swaps || []

  if (!swaps.length) {
    const empty = document.createElement('p')
    empty.textContent = 'ما عندك طلبات تبديل ألقاب معلقة'
    panel.append(empty)
  }

  swaps.forEach(item => {
    const card = document.createElement('article')
    card.className = 'request-card'

    const description = document.createElement('p')
    description.textContent = `${item.from} تطلب تبديل لقبها مع لقبك. الطلب صالح حتى ${new Date(item.expiresAt).toLocaleString('ar-EG')}`

    const accept = document.createElement('button')
    accept.type = 'button'
    accept.textContent = 'موافقة'

    const reject = document.createElement('button')
    reject.type = 'button'
    reject.textContent = 'رفض'

    accept.onclick = () => reply(item.id, true, accept, reject)
    reject.onclick = () => reply(item.id, false, accept, reject)

    card.append(description, accept, reject)
    panel.append(card)
  })

  if (data.transfer?.status === 'monthly') {
    const transfer = document.createElement('p')
    transfer.textContent = `انتقالك الشهري إلى ${data.transfer.branch}. موعد العودة: ${new Date(data.transfer.returnAt).toLocaleString('ar-EG')}`
    panel.append(transfer)
  }

  const outgoing = data.outgoing || []

  outgoing.forEach(item => {
    const line = document.createElement('p')
    line.textContent = item.status === 'pending'
      ? `طلبك إلى ${item.other} بانتظار الموافقة`
      : `تبديل الألقاب نشط حتى ${new Date(item.until).toLocaleString('ar-EG')}`
    panel.append(line)
  })
}

async function reply(id, accept, first, second) {
  first.disabled = true
  second.disabled = true

  try {
    await api('swapReply', { id, accept })
    toast(accept ? 'تمت الموافقة على التبديل' : 'تم رفض الطلب')
    await load()
  } catch (error) {
    toast(error.message)
    first.disabled = false
    second.disabled = false
  }
}

async function load() {
  await refresh()

  if (!me) return

  try {
    const [profile, inbox] = await Promise.all([
      api('me'),
      api('inbox')
    ])

    const balance = $('balance')
    const title = $('memberTitle')
    const rank = $('memberRank')

    if (balance) balance.textContent = money(profile.coins)
    if (title) title.textContent = profile.title
    if (rank) rank.textContent = profile.rank

    renderLog(profile.log || [])
    renderInbox(inbox)

    const rare = $('rareTitle')
    if (rare) {
      rare.textContent = profile.rareTitle
        ? `${profile.rareTitle} — ينتهي ${new Date(profile.rareUntil).toLocaleString('ar-EG')}`
        : 'لا يوجد لقب نادر نشط'
    }
  } catch (error) {
    toast(error.message)
  }
}

const logout = $('logout')

if (logout) {
  logout.onclick = () => {
    store.set('novaToken', '')
    location.href = 'index.html'
  }
}

const codeForm = $('codeForm')

if (codeForm) {
  codeForm.onsubmit = async event => {
    event.preventDefault()

    const form = new FormData(codeForm)

    try {
      await api('changeCode', {
        oldCode: form.get('oldCode'),
        newCode: form.get('newCode')
      })

      codeForm.reset()
      toast('تم تغيير الرمز السري')
      await load()
    } catch (error) {
      toast(error.message)
    }
  }
}

onMe(value => {
  if (value) load()
})

load()
