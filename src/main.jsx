import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import Dexie from 'dexie'
import { Barcode, Boxes, Camera, ChartNoAxesCombined, Download, Home, PackagePlus, Printer, ReceiptText, RotateCcw, Save, Search, Settings, ShoppingCart, Trash2, Upload, WalletCards, X } from 'lucide-react'
import './styles.css'

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

const db = new Dexie('retailpos_production_db')
db.version(1).stores({
  settings: 'id',
  products: '++id,&code,name,category,updatedAt',
  sales: '++id,receiptNumber,createdAt,status,paymentMethod',
  stockAdjustments: '++id,productId,createdAt',
  backupLogs: '++id,type,createdAt'
})

const money = (n, c='KES') => `${c} ${Number(n || 0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}`
const todayKey = () => new Date().toISOString().slice(0,10)
const uid = () => Math.random().toString(36).slice(2,8).toUpperCase()
const nowISO = () => new Date().toISOString()
const placeholder = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="100%" height="100%" fill="#e5e7eb"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-size="24" fill="#6b7280">No Photo</text></svg>`)
// Short date for mobile: e.g. "19 May, 14:32"
const shortDate = iso => { const d = new Date(iso); return d.toLocaleDateString(undefined,{day:'2-digit',month:'short'}) + ', ' + d.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}) }

async function fileToCompressedDataUrl(file) {
  if (!file) return ''
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Use JPG, PNG, or WebP images only.')
  if (file.size > 8 * 1024 * 1024) throw new Error('Image is too large. Use an image below 8MB.')
  const bitmap = await createImageBitmap(file)
  const max = 900
  const ratio = Math.min(max / bitmap.width, max / bitmap.height, 1)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * ratio)
  canvas.height = Math.round(bitmap.height * ratio)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/webp', 0.78)
}

function useLiveData(refresh) {
  const [settings, setSettings] = useState(undefined)
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [adjustments, setAdjustments] = useState([])
  useEffect(() => { (async () => {
    setSettings((await db.settings.get('main')) ?? null)
    setProducts(await db.products.orderBy('updatedAt').reverse().toArray())
    setSales(await db.sales.orderBy('createdAt').reverse().toArray())
    setAdjustments(await db.stockAdjustments.orderBy('createdAt').reverse().toArray())
  })() }, [refresh])
  return { settings, products, sales, adjustments }
}

function Button({children, className='', variant='primary', ...props}) {
  const styles = variant === 'ghost' ? 'bg-white text-gray-800 border border-gray-200' : variant === 'danger' ? 'bg-red-600 text-white' : variant === 'dark' ? 'bg-gray-900 text-white' : 'bg-emerald-600 text-white'
  return <button {...props} className={`rounded-2xl px-4 py-3 font-semibold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed active:scale-[.99] ${styles} ${className}`}>{children}</button>
}
function Card({children, className=''}) { return <div className={`screen-card rounded-3xl bg-white p-4 shadow-sm border border-gray-100 ${className}`}>{children}</div> }
function Input(props) { return <input {...props} className={`w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-emerald-500 ${props.className||''}`} /> }
function Select(props) { return <select {...props} className={`w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-emerald-500 ${props.className||''}`} /> }
function Textarea(props) { return <textarea {...props} className={`w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 outline-none focus:border-emerald-500 ${props.className||''}`} /> }
function Toast({msg}) { return msg ? <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-gray-950 px-5 py-3 text-sm font-semibold text-white shadow-xl no-print">{msg}</div> : null }

function usePwaInstall() {
  const [promptEvent, setPromptEvent] = useState(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const isFullscreen = window.matchMedia?.('(display-mode: fullscreen)').matches
    const isStandalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
    setInstalled(isFullscreen || isStandalone)

    const prompt = e => { e.preventDefault(); setPromptEvent(e) }
    const done = () => { setInstalled(true); setPromptEvent(null) }
    window.addEventListener('beforeinstallprompt', prompt)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', prompt)
      window.removeEventListener('appinstalled', done)
    }
  }, [])

  const install = async () => {
    if (!promptEvent) return false
    promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice.outcome === 'accepted') setPromptEvent(null)
    return choice.outcome === 'accepted'
  }

  return { canInstall: !!promptEvent && !installed, installed, install }
}

// FIX 4: Responsive heading — text-2xl on mobile, text-3xl on sm+
function PageTitle({children}) { return <h2 className="text-2xl sm:text-3xl font-black">{children}</h2> }

function Setup({onDone}) {
  const [form, setForm] = useState({businessName:'My Shop', phone:'', address:'', currency:'KES', receiptFooter:'Thank you for shopping with us.', defaultLowStockAlert:5, themeColor:'#111827'})
  const submit = async e => { e.preventDefault(); await db.settings.put({id:'main',...form,createdAt:nowISO(),updatedAt:nowISO()}); onDone('Business setup saved') }
  return <div className="min-h-screen bg-gray-950 p-4 text-white grid place-items-center">
    <form onSubmit={submit} className="w-full max-w-xl rounded-[2rem] bg-white p-6 text-gray-900 shadow-2xl">
      <div className="mb-6"><div className="mb-3 flex h-14 w-14 items-center justify-center rounded-3xl bg-emerald-600 text-white"><ShoppingCart size={28}/></div><h1 className="text-2xl sm:text-3xl font-black">Set up your shop POS</h1><p className="mt-2 text-gray-500 text-sm">No login. One phone. Offline inventory and sales.</p></div>
      <div className="grid gap-3"><Input required placeholder="Business name" value={form.businessName} onChange={e=>setForm({...form,businessName:e.target.value})}/><Input placeholder="Phone number" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/><Textarea placeholder="Business address" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/><Input placeholder="Currency" value={form.currency} onChange={e=>setForm({...form,currency:e.target.value.toUpperCase()})}/><Button className="mt-2">Start using POS</Button></div>
    </form>
  </div>
}

const pageIds = ['dashboard','pos','products','stock','sales','reports','backup','settings']
const initialPage = () => {
  const screen = new URLSearchParams(window.location.search).get('screen')
  return pageIds.includes(screen) ? screen : 'dashboard'
}

function App() {
  const [page, setPage] = useState(initialPage)
  const [refresh, setRefresh] = useState(0)
  const [toast, setToast] = useState('')
  const pwa = usePwaInstall()
  const data = useLiveData(refresh)
  const notify = (m) => { setToast(m); setTimeout(()=>setToast(''), 2600); setRefresh(x=>x+1) }
  if (data.settings === undefined) return <div className="min-h-screen bg-gray-950 text-white grid place-items-center"><div className="text-center"><div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-600"><ShoppingCart size={34}/></div><h1 className="text-2xl font-black">RetailPOS</h1></div></div>
  if (!data.settings) return <><Toast msg={toast}/><Setup onDone={notify}/></>
  return <div className="app-shell min-h-screen bg-gray-100 text-gray-900">
    <Toast msg={toast}/>
    <Top settings={data.settings} pwa={pwa}/>
    <div className="mx-auto flex max-w-7xl gap-4 p-3 pb-24 md:p-5 md:pb-5">
      <SideNav page={page} setPage={setPage}/>
      <main className="content min-w-0 flex-1">
        {page==='dashboard' && <Dashboard {...data} setPage={setPage}/>}
        {page==='pos' && <POS {...data} notify={notify}/>}
        {page==='products' && <Products {...data} notify={notify}/>}
        {page==='stock' && <Stock {...data} notify={notify}/>}
        {page==='sales' && <Sales {...data} notify={notify}/>}
        {page==='reports' && <Reports {...data}/>}
        {page==='backup' && <Backup {...data} notify={notify}/>}
        {page==='settings' && <SettingsPage settings={data.settings} notify={notify} pwa={pwa}/>}
      </main>
    </div>
    <BottomNav page={page} setPage={setPage}/>
  </div>
}

function Top({settings, pwa}) {
  return <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 px-4 py-3 backdrop-blur no-print">
    <div className="mx-auto flex max-w-7xl items-center justify-between">
      <div className="min-w-0 flex-1 pr-3">
        <h1 className="truncate text-base sm:text-xl font-black">{settings.businessName}</h1>
        <p className="text-xs text-gray-500">Offline POS • Data on this device</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {pwa?.canInstall && <button onClick={pwa.install} className="hidden rounded-2xl border border-gray-200 bg-white px-3 py-2 text-sm font-bold text-gray-800 sm:block">Install</button>}
        <div className="rounded-2xl bg-gray-900 px-3 py-2 text-sm font-bold text-white">{settings.currency}</div>
      </div>
    </div>
  </header>
}

const nav = [['dashboard',Home,'Home'],['pos',ShoppingCart,'Sell'],['products',Boxes,'Items'],['stock',PackagePlus,'Stock'],['sales',ReceiptText,'Sales'],['reports',ChartNoAxesCombined,'Reports'],['backup',Download,'Backup'],['settings',Settings,'Settings']]

function SideNav({page,setPage}) {
  return <aside className="no-print sticky top-20 hidden h-fit w-56 shrink-0 rounded-3xl bg-white p-2 shadow-sm md:block">
    {nav.map(([id,Icon,label])=><button key={id} onClick={()=>setPage(id)} className={`mb-1 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left font-bold ${page===id?'bg-gray-900 text-white':'hover:bg-gray-100'}`}><Icon size={20}/>{label}</button>)}
  </aside>
}

function BottomNav({page,setPage}) {
  return <nav className="safe no-print fixed bottom-0 left-0 right-0 z-40 flex overflow-x-auto border-t border-gray-200 bg-white px-1 py-1 gap-0.5 md:hidden" style={{scrollbarWidth:'none',WebkitOverflowScrolling:'touch'}}>
    {nav.map(([id,Icon,label])=><button key={id} onClick={()=>setPage(id)} className={`flex-shrink-0 flex flex-col items-center justify-center rounded-2xl px-2 py-2 min-w-[56px] ${page===id?'bg-gray-900 text-white':'text-gray-500'}`}>
      <Icon size={17} className="mb-0.5"/><span className="text-[9px] font-bold leading-none">{label}</span>
    </button>)}
  </nav>
}

function Dashboard({settings, products, sales, setPage}) {
  const activeSales = sales.filter(s=>s.status!=='voided')
  const today = activeSales.filter(s=>s.createdAt?.slice(0,10)===todayKey())
  const revenue = today.reduce((a,s)=>a+s.total,0)
  const profit = activeSales.reduce((a,s)=>a+s.profit,0)
  const low = products.filter(p=>p.quantity>0 && p.quantity <= (p.lowStockAlert ?? settings.defaultLowStockAlert))
  const out = products.filter(p=>p.quantity<=0)
  const inventoryValue = products.reduce((a,p)=>a+(+p.buyingPrice||0)*(+p.quantity||0),0)
  const cards = [['Today sales',money(revenue,settings.currency)],['Sales today',today.length],['Products',products.length],['Low stock',low.length],['Out of stock',out.length],['Inv. value',money(inventoryValue,settings.currency)],['Total profit',money(profit,settings.currency)]]
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><PageTitle>Dashboard</PageTitle><p className="text-gray-500 text-sm">Shop performance and inventory warnings.</p></div>
      <Button onClick={()=>setPage('pos')}><ShoppingCart className="inline mr-2" size={16}/>Start sale</Button>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([k,v])=><Card key={k}><p className="text-xs sm:text-sm font-bold text-gray-500">{k}</p><p className="mt-1 text-lg sm:text-2xl font-black leading-tight">{v}</p></Card>)}
    </div>
    <Card>
      <h3 className="mb-3 text-lg sm:text-xl font-black">Recent sales</h3>
      <div className="space-y-2">
        {activeSales.slice(0,6).map(s=><div key={s.id} className="flex justify-between rounded-2xl bg-gray-50 p-3 gap-2">
          <div className="min-w-0"><b className="block truncate text-sm">{s.receiptNumber}</b><p className="text-xs text-gray-500">{shortDate(s.createdAt)}</p></div>
          <b className="shrink-0 text-sm">{money(s.total,settings.currency)}</b>
        </div>)}
        {!activeSales.length && <p className="text-gray-500">No sales yet.</p>}
      </div>
    </Card>
  </div>
}

const emptyProduct = {name:'',code:'',barcode:'',category:'General',description:'',buyingPrice:'',sellingPrice:'',quantity:'',lowStockAlert:5,imageData:'',isActive:true}

function Products({settings, products, notify}) {
  const [editing, setEditing] = useState(null)
  const [query,setQuery]=useState('')
  const list = products.filter(p => [p.name,p.code,p.barcode,p.category].join(' ').toLowerCase().includes(query.toLowerCase()))
  const remove = async p => { if(confirm(`Delete ${p.name}? This keeps old sales but removes the item from inventory.`)){ await db.products.delete(p.id); notify('Item deleted') } }
  return <div className="grid gap-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><PageTitle>Items & inventory</PageTitle><p className="text-gray-500 text-sm">Add products, prices, stock and photos.</p></div>
      <Button onClick={()=>setEditing(emptyProduct)}><PackagePlus className="inline mr-1" size={16}/>Add item</Button>
    </div>
    {editing && <ProductForm settings={settings} product={editing} onClose={()=>setEditing(null)} notify={notify} products={products}/>}
    <Card>
      <div className="relative"><Search className="absolute left-4 top-3.5 text-gray-400" size={20}/>
      <Input className="pl-12" placeholder="Search by name, code, barcode, category" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    </Card>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {list.map(p=><Card key={p.id}>
        <div className="flex gap-3">
          <img src={p.imageData||placeholder} className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 rounded-2xl object-cover"/>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-black">{p.name}</h3>
            <p className="text-xs font-bold text-emerald-700">Code: {p.code}</p>
            <p className="text-xs text-gray-500">{p.category}</p>
            <p className="mt-1 font-black text-sm">{money(p.sellingPrice,settings.currency)}</p>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${p.quantity<=0?'bg-red-100 text-red-700':p.quantity<=(p.lowStockAlert??settings.defaultLowStockAlert)?'bg-amber-100 text-amber-700':'bg-emerald-100 text-emerald-700'}`}>Stock: {p.quantity}</span>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="ghost" onClick={()=>setEditing(p)}>Edit</Button>
          <Button variant="danger" onClick={()=>remove(p)}><Trash2 className="inline" size={15}/></Button>
        </div>
      </Card>)}
    </div>
    {!list.length && <Card><p className="text-gray-500">No items found.</p></Card>}
  </div>
}

function ProductForm({settings, product, onClose, notify, products}) {
  const [form,setForm]=useState({...emptyProduct,...product})
  const [busy,setBusy]=useState(false)
  const save = async e => { e.preventDefault(); setBusy(true); try {
    const code = form.code.trim().toUpperCase(); if(!code) throw new Error('Unique item code is required.')
    if(!form.name.trim()) throw new Error('Product name is required.')
    if(Number(form.sellingPrice)<=0) throw new Error('Selling price must be above zero.')
    if(Number(form.buyingPrice)<0 || Number(form.quantity)<0) throw new Error('Buying price and stock cannot be negative.')
    const dup = products.find(p=>p.code.toUpperCase()===code && p.id!==form.id); if(dup) throw new Error('That unique item code already exists.')
    const data = {...form, code, buyingPrice:+form.buyingPrice||0, sellingPrice:+form.sellingPrice||0, quantity:+form.quantity||0, lowStockAlert:+form.lowStockAlert||0, updatedAt:nowISO(), createdAt:form.createdAt||nowISO()}
    await db.products.put(data); notify(form.id?'Item updated':'Item added'); onClose()
  } catch(err){ alert(err.message) } finally { setBusy(false) } }
  const img = async e => { try { const data = await fileToCompressedDataUrl(e.target.files?.[0]); setForm({...form,imageData:data}) } catch(err){ alert(err.message) } }
  return <Card>
    <form onSubmit={save} className="grid gap-3">
      <div className="flex items-center justify-between"><h3 className="text-lg font-black">{form.id?'Edit item':'Add item'}</h3><Button type="button" variant="ghost" onClick={onClose}>Close</Button></div>
      <div className="grid gap-3 md:grid-cols-2">
        <Input required placeholder="Item name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
        <Input required placeholder="Unique code e.g. MILK-500" value={form.code} onChange={e=>setForm({...form,code:e.target.value})}/>
        <Input placeholder="Barcode (optional)" value={form.barcode||''} onChange={e=>setForm({...form,barcode:e.target.value})}/>
        <Input placeholder="Category" value={form.category} onChange={e=>setForm({...form,category:e.target.value})}/>
        <Input type="number" min="0" step="0.01" placeholder="Buying price" value={form.buyingPrice} onChange={e=>setForm({...form,buyingPrice:e.target.value})}/>
        <Input type="number" min="0" step="0.01" placeholder="Selling price" value={form.sellingPrice} onChange={e=>setForm({...form,sellingPrice:e.target.value})}/>
        <Input type="number" min="0" placeholder="Stock quantity" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/>
        <Input type="number" min="0" placeholder="Low stock alert" value={form.lowStockAlert} onChange={e=>setForm({...form,lowStockAlert:e.target.value})}/>
      </div>
      <Textarea placeholder="Description" value={form.description||''} onChange={e=>setForm({...form,description:e.target.value})}/>
      <div className="flex flex-wrap items-center gap-3">
        <img src={form.imageData||placeholder} className="h-24 w-24 rounded-3xl object-cover"/>
        <label className="cursor-pointer rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-4 py-3 font-bold text-sm"><Camera className="inline mr-2" size={16}/>Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={img}/></label>
        {form.imageData && <Button type="button" variant="ghost" onClick={()=>setForm({...form,imageData:''})}>Remove</Button>}
      </div>
      <Button disabled={busy}><Save className="inline mr-2" size={16}/>{busy?'Saving...':'Save item'}</Button>
    </form>
  </Card>
}

// FIX 1: Floating cart FAB on mobile. Cart slides up as a bottom sheet.
// FIX 2: Removed autoFocus so keyboard doesn't pop open on Android immediately.
function POS({settings, products, notify}) {
  const [q,setQ]=useState('')
  const [cart,setCart]=useState([])
  const [discount,setDiscount]=useState(0)
  const [pay,setPay]=useState('Cash')
  const [receipt,setReceipt]=useState(null)
  const [cartOpen,setCartOpen]=useState(false)

  const term = q.trim().toLowerCase()
  const activeProducts = products.filter(p=>p.isActive!==false)
  const found = activeProducts.filter(p=>!term || [p.name,p.code,p.barcode,p.category].join(' ').toLowerCase().includes(term)).slice(0, term ? 40 : 12)
  const exact = term ? activeProducts.find(p=>p.code?.toLowerCase()===term || p.barcode?.toLowerCase()===term) : null
  const recalc = i => ({...i,total:i.quantity*i.sellingPrice,profit:i.quantity*(i.sellingPrice-i.buyingPrice)})
  const add = (p, clearSearch=false) => {
    if(p.quantity<=0 && !confirm('This item is out of stock. Continue anyway?')) return
    setCart(c=>{ const ex=c.find(i=>i.productId===p.id); if(ex) return c.map(i=>i.productId===p.id?recalc({...i,quantity:i.quantity+1}):i); return [...c,recalc({productId:p.id,productName:p.name,code:p.code,productImage:p.imageData,quantity:1,buyingPrice:+p.buyingPrice||0,sellingPrice:+p.sellingPrice||0})] })
    if(clearSearch) setQ('')
  }
  const submitSearch = e => { e.preventDefault(); if(!term) return; const item = exact || (found.length===1 ? found[0] : null); if(item) return add(item, true); if(!found.length) alert('No item found for that code or search.') }
  const change = (id,delta) => setCart(c=>c.map(i=>i.productId===id?{...i,quantity:Math.max(1,i.quantity+delta)}:i).map(i=>({...i,total:i.quantity*i.sellingPrice,profit:i.quantity*(i.sellingPrice-i.buyingPrice)})))
  const subtotal = cart.reduce((a,i)=>a+i.total,0)
  const total = Math.max(0,subtotal-(+discount||0))
  const profit = cart.reduce((a,i)=>a+i.profit,0)-(+discount||0)
  const cartQty = cart.reduce((a,i)=>a+i.quantity,0)

  const complete = async () => {
    if(!cart.length) return alert('Cart is empty.')
    if((+discount||0)>subtotal) return alert('Discount cannot be greater than subtotal.')
    for (const item of cart) { const p=products.find(x=>x.id===item.productId); if(p && item.quantity>p.quantity && !confirm(`${p.name} has only ${p.quantity} in stock. Sell anyway?`)) return }
    const sale={receiptNumber:`RCPT-${new Date().toISOString().slice(0,10).replaceAll('-','')}-${uid()}`, items:cart, subtotal, discount:+discount||0, total, paymentMethod:pay, profit, status:'paid', createdAt:nowISO(), updatedAt:nowISO()}
    await db.transaction('rw', db.sales, db.products, async()=>{ await db.sales.add(sale); for(const item of cart){ const p=await db.products.get(item.productId); if(p) await db.products.update(p.id,{quantity:Math.max(0,(+p.quantity||0)-item.quantity), updatedAt:nowISO()}) } })
    setReceipt(sale); setCart([]); setDiscount(0); setCartOpen(false); notify('Sale completed')
  }

  const CartPanel = () => <div className="grid gap-3">
    <div className="space-y-2">
      {cart.map(i=><div key={i.productId} className="flex items-center gap-2 rounded-2xl bg-gray-50 p-2">
        <img src={i.productImage||placeholder} className="h-12 w-12 shrink-0 rounded-xl object-cover"/>
        <div className="min-w-0 flex-1">
          <b className="line-clamp-1 text-sm">{i.productName}</b>
          <p className="text-xs text-gray-500">{i.code}</p>
          <p className="text-sm font-bold">{money(i.total,settings.currency)}</p>
        </div>
        <button onClick={()=>change(i.productId,-1)} className="h-8 w-8 rounded-xl bg-white border border-gray-200 font-black text-sm">-</button>
        <b className="w-5 text-center text-sm">{i.quantity}</b>
        <button onClick={()=>change(i.productId,1)} className="h-8 w-8 rounded-xl bg-white border border-gray-200 font-black text-sm">+</button>
        <button onClick={()=>setCart(c=>c.filter(x=>x.productId!==i.productId))} className="text-red-500 pl-1"><Trash2 size={16}/></button>
      </div>)}
      {!cart.length && <p className="text-gray-500 py-4 text-center">Add items from the product list.</p>}
    </div>
    <Input type="number" min="0" step="0.01" placeholder="Discount" value={discount} onChange={e=>setDiscount(e.target.value)}/>
    <Select value={pay} onChange={e=>setPay(e.target.value)}>
      {['Cash','M-Pesa','Card','Bank Transfer','Other'].map(x=><option key={x}>{x}</option>)}
    </Select>
    <div className="rounded-2xl bg-gray-950 p-4 text-white">
      <div className="flex justify-between text-sm"><span>Subtotal</span><b>{money(subtotal,settings.currency)}</b></div>
      <div className="flex justify-between text-sm"><span>Discount</span><b>{money(discount,settings.currency)}</b></div>
      <div className="mt-2 flex justify-between text-xl font-black"><span>Total</span><span>{money(total,settings.currency)}</span></div>
    </div>
    <Button disabled={!cart.length} onClick={complete}><WalletCards className="inline mr-2" size={16}/>Complete sale</Button>
    <Button variant="ghost" onClick={()=>setCart([])}>Clear cart</Button>
  </div>

  return <div className="grid gap-4">
    {/* Header */}
    <div><PageTitle>Make a sale</PageTitle><p className="text-gray-500 text-sm">Search by item code, barcode, or product name.</p></div>

    {/* Search — no autoFocus on mobile */}
    <Card>
      <form onSubmit={submitSearch} className="grid gap-2 sm:grid-cols-[1fr_auto]">
        <div className="relative">
          <Barcode className="absolute left-4 top-3.5 text-gray-400" size={20}/>
          <Input className="pl-12" placeholder="Scan or type item code, barcode, or name" value={q} onChange={e=>setQ(e.target.value)}/>
        </div>
        <Button type="submit" disabled={!term}>Add</Button>
      </form>
    </Card>

    {/* Desktop: side-by-side layout */}
    <div className="hidden xl:grid xl:grid-cols-[1fr_420px] xl:gap-4">
      <div className="grid gap-3 content-start">
        <div className="grid grid-cols-3 gap-3">
          {found.map(p=><ProductTile key={p.id} p={p} settings={settings} onAdd={add}/>)}
        </div>
      </div>
      <Card className="h-fit">
        <h3 className="mb-3 text-xl font-black">Cart</h3>
        <CartPanel/>
      </Card>
    </div>

    {/* Mobile: product grid only, cart is a FAB + bottom sheet */}
    <div className="xl:hidden">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {found.map(p=><ProductTile key={p.id} p={p} settings={settings} onAdd={add}/>)}
      </div>

      {/* Floating Cart Button */}
      <button
        onClick={()=>setCartOpen(true)}
        aria-label={`Open cart with ${cartQty} item${cartQty===1?'':'s'}`}
        className="fixed bottom-20 right-4 z-40 flex items-center gap-2 rounded-full bg-gray-900 py-3 px-4 text-white shadow-2xl active:scale-95 md:hidden no-print"
      >
        <ShoppingCart size={20}/>
        {cartQty > 0 && <span className="font-black text-sm">{cartQty}</span>}
        {cart.length > 0 && <span className="text-xs font-bold opacity-80">{money(total,settings.currency)}</span>}
      </button>

      {/* Cart Bottom Sheet */}
      {cartOpen && <div className="fixed inset-0 z-50 flex flex-col justify-end md:hidden">
        <div className="absolute inset-0 bg-black/50" onClick={()=>setCartOpen(false)}/>
        <div className="relative rounded-t-3xl bg-white p-4 max-h-[85vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-black">Cart {cartQty > 0 && <span className="ml-1 text-emerald-600">({cartQty})</span>}</h3>
            <button onClick={()=>setCartOpen(false)} className="rounded-full bg-gray-100 p-2"><X size={18}/></button>
          </div>
          <CartPanel/>
          <div className="h-4"/>
        </div>
      </div>}
    </div>

    {receipt && <ReceiptModal sale={receipt} settings={settings} onClose={()=>setReceipt(null)}/>}
  </div>
}

function ProductTile({p, settings, onAdd}) {
  return <button onClick={()=>onAdd(p)} className="rounded-3xl bg-white p-2.5 text-left shadow-sm border border-gray-100 active:scale-[.98]">
    <img src={p.imageData||placeholder} className="mb-2 h-24 w-full rounded-2xl object-cover"/>
    <b className="line-clamp-2 text-xs sm:text-sm leading-tight">{p.name}</b>
    <p className="text-[10px] font-bold text-emerald-700 mt-0.5">{p.code}</p>
    <p className="font-black text-sm mt-0.5">{money(p.sellingPrice,settings.currency)}</p>
    <p className={`text-[10px] font-bold ${p.quantity<=0?'text-red-600':'text-gray-400'}`}>Stock {p.quantity}</p>
  </button>
}

function ReceiptModal({sale, settings, onClose}) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
    <div className="max-h-[90vh] w-full max-w-md overflow-auto rounded-3xl bg-white p-4">
      <Receipt sale={sale} settings={settings}/>
      <div className="no-print mt-4 grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onClose}>Close</Button>
        <Button onClick={()=>window.print()}><Printer className="inline mr-2" size={16}/>Print</Button>
      </div>
    </div>
  </div>
}

function Receipt({sale, settings}) {
  return <div className="receipt-print rounded-2xl border border-gray-200 bg-white p-4">
    <div className="text-center"><h2 className="text-xl font-black">{settings.businessName}</h2><p className="text-sm">{settings.phone}</p><p className="text-sm">{settings.address}</p><p className="mt-2 font-black text-sm">{sale.receiptNumber}</p><p className="text-xs text-gray-500">{new Date(sale.createdAt).toLocaleString()}</p></div>
    <hr className="my-3"/>
    {sale.items.map(i=><div key={i.productId} className="mb-2 flex justify-between gap-2 text-sm"><span>{i.productName}<br/><b>{i.quantity} × {money(i.sellingPrice,settings.currency)}</b></span><b>{money(i.total,settings.currency)}</b></div>)}
    <hr className="my-3"/>
    <div className="space-y-1 text-sm"><div className="flex justify-between"><span>Subtotal</span><b>{money(sale.subtotal,settings.currency)}</b></div><div className="flex justify-between"><span>Discount</span><b>{money(sale.discount,settings.currency)}</b></div><div className="flex justify-between text-lg font-black"><span>Total</span><span>{money(sale.total,settings.currency)}</span></div><div className="flex justify-between"><span>Payment</span><b>{sale.paymentMethod}</b></div></div>
    <p className="mt-4 text-center text-sm font-bold">{settings.receiptFooter}</p>
  </div>
}

const PAGE_SIZE = 20

// FIX 3: Stock adjustments — table on desktop, card list on mobile
function Stock({products, adjustments, notify}) {
  const [form,setForm]=useState({productId:'',type:'add',qty:'',reason:'New stock received'})
  const [visibleCount,setVisibleCount]=useState(PAGE_SIZE)
  const submit=async e=>{
    e.preventDefault()
    const p=products.find(x=>x.id===+form.productId); if(!p) return alert('Select product')
    const qty=+form.qty; if(qty<=0) return alert('Enter quantity')
    const newQty=form.type==='add'?p.quantity+qty:Math.max(0,p.quantity-qty)
    await db.transaction('rw',db.products,db.stockAdjustments,async()=>{
      await db.products.update(p.id,{quantity:newQty,updatedAt:nowISO()})
      await db.stockAdjustments.add({productId:p.id,productName:p.name,productImage:p.imageData,adjustmentType:form.type,quantityChanged:qty,previousQuantity:p.quantity,newQuantity:newQty,reason:form.reason,createdAt:nowISO()})
    })
    setForm({...form,qty:''}); notify('Stock updated')
  }
  const visible = adjustments.slice(0, visibleCount)
  return <div className="grid gap-4">
    <PageTitle>Stock management</PageTitle>
    <Card>
      <form onSubmit={submit} className="grid gap-3 md:grid-cols-5">
        <Select required value={form.productId} onChange={e=>setForm({...form,productId:e.target.value})}>
          <option value="">Select item</option>
          {products.map(p=><option key={p.id} value={p.id}>{p.name} — {p.code} (stock {p.quantity})</option>)}
        </Select>
        <Select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}>
          <option value="add">Add stock</option><option value="reduce">Reduce stock</option>
        </Select>
        <Input type="number" min="1" placeholder="Quantity" value={form.qty} onChange={e=>setForm({...form,qty:e.target.value})}/>
        <Select value={form.reason} onChange={e=>setForm({...form,reason:e.target.value})}>
          {['New stock received','Damaged item','Expired item','Lost item','Correction','Other'].map(r=><option key={r}>{r}</option>)}
        </Select>
        <Button>Save</Button>
      </form>
    </Card>
    <Card>
      <h3 className="mb-3 text-lg sm:text-xl font-black">Adjustment history</h3>
      {/* Desktop: table */}
      <div className="hidden sm:block overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b"><th className="pb-2 pr-3">Item</th><th className="pb-2 pr-3">Type</th><th className="pb-2 pr-3">Qty</th><th className="pb-2 pr-3">Before</th><th className="pb-2 pr-3">After</th><th className="pb-2 pr-3">Reason</th><th className="pb-2">Date</th></tr></thead>
          <tbody>{visible.map(a=><tr key={a.id} className="border-b"><td className="py-2 pr-3 font-bold">{a.productName}</td><td className="pr-3">{a.adjustmentType}</td><td className="pr-3">{a.quantityChanged}</td><td className="pr-3">{a.previousQuantity}</td><td className="pr-3">{a.newQuantity}</td><td className="pr-3">{a.reason}</td><td className="whitespace-nowrap">{shortDate(a.createdAt)}</td></tr>)}</tbody>
        </table>
      </div>
      {/* Mobile: card list */}
      <div className="sm:hidden space-y-2">
        {visible.map(a=><div key={a.id} className="rounded-2xl bg-gray-50 p-3">
          <div className="flex items-start justify-between gap-2">
            <b className="text-sm">{a.productName}</b>
            <span className={`shrink-0 text-xs font-bold px-2 py-0.5 rounded-full ${a.adjustmentType==='add'?'bg-emerald-100 text-emerald-700':'bg-red-100 text-red-700'}`}>{a.adjustmentType==='add'?'+':'-'}{a.quantityChanged}</span>
          </div>
          <p className="text-xs text-gray-500 mt-1">{a.reason}</p>
          <div className="flex justify-between mt-1">
            <span className="text-xs text-gray-400">{a.previousQuantity} → {a.newQuantity}</span>
            <span className="text-xs text-gray-400">{shortDate(a.createdAt)}</span>
          </div>
        </div>)}
        {!visible.length && <p className="text-gray-500 text-center py-4">No adjustments yet.</p>}
      </div>
      {adjustments.length > visibleCount && <Button variant="ghost" className="mt-3 w-full" onClick={()=>setVisibleCount(v=>v+PAGE_SIZE)}>Show more ({adjustments.length - visibleCount} remaining)</Button>}
    </Card>
  </div>
}

// FIX 5: Receipt numbers truncated + action buttons always visible
function Sales({settings, sales, notify}) {
  const [open,setOpen]=useState(null)
  const [visibleCount,setVisibleCount]=useState(PAGE_SIZE)
  const voidSale=async s=>{
    const reason=prompt('Void reason'); if(!reason)return
    const restore=confirm('Restore sold stock to inventory?')
    await db.transaction('rw',db.sales,db.products,async()=>{
      await db.sales.update(s.id,{status:'voided',voidReason:reason,updatedAt:nowISO()})
      if(restore){for(const i of s.items){const p=await db.products.get(i.productId); if(p) await db.products.update(p.id,{quantity:(+p.quantity||0)+i.quantity,updatedAt:nowISO()})}}
    }); notify('Sale voided')
  }
  const visible = sales.slice(0, visibleCount)
  return <div className="grid gap-4">
    <PageTitle>Sales history</PageTitle>
    <div className="grid gap-3">
      {visible.map(s=><Card key={s.id}>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            {/* FIX 5: truncate long receipt number, show short date */}
            <h3 className="truncate text-sm font-black">{s.receiptNumber}</h3>
            <p className="text-xs text-gray-500">{shortDate(s.createdAt)} • {s.paymentMethod}</p>
            <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-bold ${s.status==='voided'?'bg-red-100 text-red-700':'bg-emerald-100 text-emerald-700'}`}>{s.status}</span>
          </div>
          {/* Amount + buttons always in a row, never pushed off screen */}
          <div className="flex items-center justify-between sm:flex-col sm:items-end gap-2">
            <p className="text-lg font-black">{money(s.total,settings.currency)}</p>
            <div className="flex gap-2">
              <Button variant="ghost" className="py-2 px-3 text-xs" onClick={()=>setOpen(s)}>Receipt</Button>
              {s.status!=='voided'&&<Button variant="danger" className="py-2 px-3 text-xs" onClick={()=>voidSale(s)}>Void</Button>}
            </div>
          </div>
        </div>
      </Card>)}
    </div>
    {sales.length > visibleCount && <Button variant="ghost" className="w-full" onClick={()=>setVisibleCount(v=>v+PAGE_SIZE)}>Show more ({sales.length - visibleCount} remaining)</Button>}
    {!visible.length && <Card><p className="text-gray-500">No sales yet.</p></Card>}
    {open&&<ReceiptModal sale={open} settings={settings} onClose={()=>setOpen(null)}/>}
  </div>
}

// FIX 6: Reports date filter — stable 2-col grid, no layout jump, count shown inline
function Reports({settings, products, sales, adjustments}) {
  const [dateFrom,setDateFrom]=useState('')
  const [dateTo,setDateTo]=useState('')

  const filtered = useMemo(()=>{
    let s = sales.filter(x=>x.status!=='voided')
    if(dateFrom) s = s.filter(x=>x.createdAt>=dateFrom)
    if(dateTo)   s = s.filter(x=>x.createdAt<=dateTo+'T23:59:59')
    return s
  },[sales,dateFrom,dateTo])

  const rev=filtered.reduce((a,s)=>a+s.total,0)
  const cost=filtered.reduce((a,s)=>a+s.items.reduce((b,i)=>b+i.buyingPrice*i.quantity,0),0)
  const profit=filtered.reduce((a,s)=>a+s.profit,0)
  const sold={}; filtered.forEach(s=>s.items.forEach(i=>{sold[i.productName]=(sold[i.productName]||0)+i.quantity}))
  const best=Object.entries(sold).sort((a,b)=>b[1]-a[1]).slice(0,10)
  const lowStock = products.filter(p=>p.quantity <= (p.lowStockAlert ?? settings.defaultLowStockAlert))
  const hasFilter = dateFrom || dateTo

  return <div className="grid gap-4">
    <PageTitle>Reports</PageTitle>

    {/* FIX 6: Always 2-col grid. Clear + count are shown inside same row as stable children */}
    <Card>
      <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
        <h3 className="text-base font-black">Date range</h3>
        {hasFilter && <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-emerald-700">{filtered.length} sale{filtered.length!==1?'s':''}</span>
          <button onClick={()=>{setDateFrom('');setDateTo('')}} className="text-xs font-bold text-red-600 underline">Clear</button>
        </div>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="mb-1 block text-xs font-bold text-gray-500">From</label><Input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}/></div>
        <div><label className="mb-1 block text-xs font-bold text-gray-500">To</label><Input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)}/></div>
      </div>
    </Card>

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card><p className="text-xs sm:text-sm text-gray-500 font-bold">Revenue</p><p className="text-lg sm:text-2xl font-black">{money(rev,settings.currency)}</p></Card>
      <Card><p className="text-xs sm:text-sm text-gray-500 font-bold">Cost</p><p className="text-lg sm:text-2xl font-black">{money(cost,settings.currency)}</p></Card>
      <Card><p className="text-xs sm:text-sm text-gray-500 font-bold">Profit</p><p className="text-lg sm:text-2xl font-black">{money(profit,settings.currency)}</p></Card>
      <Card><p className="text-xs sm:text-sm text-gray-500 font-bold">Sales</p><p className="text-lg sm:text-2xl font-black">{filtered.length}</p></Card>
    </div>

    <Card>
      <h3 className="mb-3 text-lg font-black">Best-selling items</h3>
      {best.map(([name,qty])=><div key={name} className="flex justify-between border-b py-2 text-sm"><b className="truncate pr-2">{name}</b><span className="shrink-0">{qty} sold</span></div>)}
      {!best.length&&<p className="text-gray-500">No sales yet.</p>}
    </Card>

    <Card>
      <h3 className="mb-3 text-lg font-black">Stock warnings</h3>
      {lowStock.map(p=><div key={p.id} className="flex justify-between border-b py-2 gap-2">
        <b className="text-sm truncate">{p.name}</b>
        <span className={`shrink-0 text-xs font-bold px-2 py-1 rounded-full ${p.quantity<=0?'bg-red-100 text-red-700':'bg-amber-100 text-amber-700'}`}>
          {p.quantity<=0?'Out':'Low'} ({p.quantity})
        </span>
      </div>)}
      {!lowStock.length&&<p className="text-gray-500">All items have sufficient stock.</p>}
    </Card>

    <ExportButtons settings={settings} products={products} sales={filtered} adjustments={adjustments} label={hasFilter?'Export filtered range':'Export all'}/>
  </div>
}

function ExportButtons({products,sales,adjustments,label='Export all'}) {
  const csv=(name, rows)=>{ const text='\ufeff'+rows.map(r=>r.map(v=>`"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\r\n'); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'})); a.download=name; a.click(); URL.revokeObjectURL(a.href)}
  return <Card>
    <h3 className="mb-1 text-lg font-black">Export CSV</h3>
    <p className="mb-3 text-xs text-gray-500">{label}</p>
    <div className="flex flex-wrap gap-2">
      <Button variant="ghost" className="text-xs py-2 px-3" onClick={()=>csv('products.csv',[['Code','Name','Category','Buying','Selling','Stock'],...products.map(p=>[p.code,p.name,p.category,p.buyingPrice,p.sellingPrice,p.quantity])])}>Products CSV</Button>
      <Button variant="ghost" className="text-xs py-2 px-3" onClick={()=>csv('sales.csv',[['Receipt','Date','Total','Discount','Payment','Status'],...sales.map(s=>[s.receiptNumber,s.createdAt,s.total,s.discount||0,s.paymentMethod,s.status])])}>Sales CSV</Button>
      <Button variant="ghost" className="text-xs py-2 px-3" onClick={()=>csv('stock-adjustments.csv',[['Item','Type','Qty','Before','After','Reason','Date'],...adjustments.map(a=>[a.productName,a.adjustmentType,a.quantityChanged,a.previousQuantity,a.newQuantity,a.reason,a.createdAt])])}>Stock CSV</Button>
      <Button variant="ghost" className="text-xs py-2 px-3" onClick={()=>window.print()}>Print report</Button>
    </div>
  </Card>
}

function Backup({settings, products, sales, adjustments, notify}) {
  const exportJson=async()=>{
    const data={app:'RetailPOS Production',version:2,exportedAt:nowISO(),settings,products,sales,adjustments}
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'})); a.download=`retailpos-backup-${todayKey()}.json`; a.click(); URL.revokeObjectURL(a.href)
    await db.backupLogs.add({type:'export',createdAt:nowISO()}); notify('Backup exported')
  }
  const importJson=async e=>{
    const file=e.target.files?.[0]; if(!file)return
    try{
      const data=JSON.parse(await file.text())
      if(!data.products||!data.sales||!data.settings) throw new Error('Invalid backup file')
      if(!confirm('This will replace current POS data. Continue?')) return
      await db.transaction('rw',db.settings,db.products,db.sales,db.stockAdjustments,async()=>{
        await db.settings.clear(); await db.products.clear(); await db.sales.clear(); await db.stockAdjustments.clear()
        await db.settings.put({...data.settings,id:'main'}); await db.products.bulkPut(data.products); await db.sales.bulkPut(data.sales); await db.stockAdjustments.bulkPut(data.adjustments||[])
      }); notify('Backup restored')
    }catch(err){alert(err.message)}
  }
  return <div className="grid gap-4">
    <PageTitle>Backup & restore</PageTitle>
    <Card className="border-amber-200 bg-amber-50"><p className="font-bold text-amber-900 text-sm">Your data is stored only on this phone/browser. If the phone is lost, reset, or browser data is cleared, your POS data may be lost. Export backups regularly.</p></Card>
    <Card><div className="grid gap-3 md:grid-cols-2"><Button onClick={exportJson}><Download className="inline mr-2" size={16}/>Export JSON backup</Button><label className="rounded-2xl bg-gray-900 px-4 py-3 text-center font-semibold text-white shadow-sm cursor-pointer"><Upload className="inline mr-2" size={16}/>Import backup<input type="file" accept="application/json" className="hidden" onChange={importJson}/></label></div></Card>
  </div>
}

function SettingsPage({settings, notify, pwa}) {
  const [form,setForm]=useState(settings)
  const reset=async()=>{if(confirm('Factory reset deletes all local POS data. Continue?')){await db.delete(); location.reload()}}
  const save=async e=>{e.preventDefault(); await db.settings.put({...form,id:'main',updatedAt:nowISO()}); notify('Settings saved')}
  return <div className="grid gap-4">
    <PageTitle>Settings</PageTitle>
    {pwa?.canInstall && <Card><h3 className="mb-3 text-lg font-black">Android app mode</h3><Button type="button" onClick={pwa.install}><Download className="inline mr-2" size={16}/>Install app</Button></Card>}
    <Card>
      <form onSubmit={save} className="grid gap-3">
        <Input required placeholder="Business name" value={form.businessName} onChange={e=>setForm({...form,businessName:e.target.value})}/>
        <Input placeholder="Phone" value={form.phone||''} onChange={e=>setForm({...form,phone:e.target.value})}/>
        <Textarea placeholder="Address" value={form.address||''} onChange={e=>setForm({...form,address:e.target.value})}/>
        <Input placeholder="Currency" value={form.currency||'KES'} onChange={e=>setForm({...form,currency:e.target.value.toUpperCase()})}/>
        <Input placeholder="Receipt footer" value={form.receiptFooter||''} onChange={e=>setForm({...form,receiptFooter:e.target.value})}/>
        {/* FIX: use ?? so 0 renders as 0, not 5 */}
        <Input type="number" min="0" placeholder="Default low stock alert" value={form.defaultLowStockAlert ?? 5} onChange={e=>setForm({...form,defaultLowStockAlert:+e.target.value})}/>
        <Button>Save settings</Button>
      </form>
    </Card>
    <Card>
      <h3 className="mb-2 text-lg font-black text-red-700">Danger zone</h3>
      <Button variant="danger" onClick={reset}><RotateCcw className="inline mr-2" size={16}/>Factory reset app</Button>
    </Card>
  </div>
}

createRoot(document.getElementById('root')).render(<App />)
