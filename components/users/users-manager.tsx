'use client';

import { useState, type FormEvent } from 'react';
import { Search, UserPlus, UserRound, ShieldCheck } from 'lucide-react';
import AlertDialog from '@/components/ui/alert-dialog';
import Button from '@/components/ui/button';

type User = { id: string; name: string; email: string; role: 'ADMIN' | 'INVENTORY_MANAGER' | 'OPERATOR' | 'VIEWER'; isActive: boolean };
const roles: Record<User['role'], string> = {
  ADMIN: 'Administrador', INVENTORY_MANAGER: 'Gestor de inventario', OPERATOR: 'Operador', VIEWER: 'Solo lectura',
};
const emptyForm = { name: '', email: '', password: '', role: 'OPERATOR' };
type Pending = { user: User; role?: User['role'] };

export default function UsersManager({ initial }: { initial: User[] }) {
  const [users, setUsers] = useState(initial);
  const [form, setForm] = useState(emptyForm);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const filtered = users.filter(u => (u.name + ' ' + u.email + ' ' + roles[u.role]).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  async function create(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await fetch('/api/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const d = await r.json();
      if (!r.ok) throw Error(d.error ?? 'No se pudo crear el usuario.');
      setUsers(old => [d.user, ...old]); setForm(emptyForm); setNotice('Usuario creado correctamente.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Error de conexión'); }
    finally { setBusy(false); }
  }
  async function applyChange() {
    if (!pending || busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { user, role } = pending;
      const r = await fetch('/api/users/' + encodeURIComponent(user.id), role
        ? { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role }) }
        : { method: 'DELETE' });
      const d = await r.json();
      if (!r.ok) throw Error(d.error ?? 'No se pudo modificar el usuario.');
      setUsers(old => old.map(u => u.id === user.id ? d.user : u));
      setNotice(role ? 'Rol actualizado correctamente.' : 'Usuario desactivado correctamente.');
      setPending(null);
    } catch (e) { setError(e instanceof Error ? e.message : 'Error de conexión'); }
    finally { setBusy(false); }
  }
  function askChange(user: User, role?: User['role']) { setError(''); setNotice(''); setPending({ user, role }); }

  return <div className="space-y-6">
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {[
        { label: 'Usuarios registrados', value: users.length, icon: UserRound },
        { label: 'Cuentas activas', value: users.filter(u => u.isActive).length, icon: ShieldCheck },
        { label: 'Cuentas inactivas', value: users.filter(u => !u.isActive).length, icon: UserRound },
      ].map(({label, value, icon: Icon}) => <article key={label} className="app-panel flex items-center gap-4 p-4"><span className="shrink-0 rounded-xl bg-[var(--app-accent-soft)] p-3 text-[var(--app-accent)]"><Icon size={21} aria-hidden="true"/></span><div className="min-w-0"><p className="text-xs text-[var(--app-muted)]">{label}</p><p className="text-2xl font-bold tabular-nums">{value}</p></div></article>)}
    </section>
    <section className="app-panel p-5">
      <h2 className="flex items-center gap-2 text-lg font-bold"><UserPlus size={20} aria-hidden="true"/> Crear usuario</h2>
      <form onSubmit={create} className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium"><span>Nombre completo</span><input required minLength={2} maxLength={100} className="app-field" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
        <label className="space-y-1.5 text-sm font-medium"><span>Correo electrónico</span><input required type="email" className="app-field" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
        <label className="space-y-1.5 text-sm font-medium"><span>Contraseña</span><input required minLength={10} type="password" autoComplete="new-password" placeholder="Mínimo 10 caracteres" className="app-field" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label>
        <label className="space-y-1.5 text-sm font-medium"><span>Rol de acceso</span><select className="app-field" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{Object.entries(roles).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
        <Button type="submit" isLoading={busy && !pending} disabled={busy} className="md:col-span-2 md:justify-self-end"><UserPlus size={17}/> Crear usuario</Button>
      </form>
    </section>
    {notice && <p role="status" className="app-feedback app-feedback-success">{notice}</p>}
    {error && !pending && <p role="alert" className="app-feedback app-feedback-danger">{error}</p>}
    <section className="app-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--app-border)] p-5">
        <div><h2 className="font-bold">Usuarios registrados</h2><p className="text-xs text-[var(--app-muted)]">{filtered.length} resultados</p></div>
        <label className="app-search-field w-full sm:max-w-80"><Search size={18} aria-hidden="true"/><input aria-label="Buscar usuarios" placeholder="Nombre, correo o rol" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      </div>
      {filtered.length === 0 ? <p className="p-10 text-center text-sm text-[var(--app-muted)]">No se encontraron usuarios.</p> : <div className="divide-y divide-[var(--app-border)]">
        {filtered.map(u=><article key={u.id} className="grid min-w-0 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(160px,200px)] sm:items-center lg:grid-cols-[minmax(0,1fr)_200px_88px_110px]">
          <div className="flex min-w-0 items-center gap-3"><span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--app-hover)] font-semibold text-[var(--app-muted)]">{u.name.slice(0,1).toUpperCase()}</span><div className="min-w-0"><p className="break-words font-semibold">{u.name}</p><p className="break-all text-xs text-[var(--app-muted)]">{u.email}</p></div></div>
          <select disabled={busy} aria-label={'Rol de '+u.name} className="app-field" value={u.role} onChange={e=>askChange(u,e.target.value as User['role'])}>{Object.entries(roles).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
          <span className={'justify-self-start rounded-full px-3 py-1 text-xs font-semibold '+(u.isActive?'bg-[var(--app-success-soft)] text-[var(--app-success)]':'bg-[var(--app-hover)] text-[var(--app-muted)]')}>{u.isActive?'Activo':'Inactivo'}</span>
          {u.isActive&&<Button variant="secondary" disabled={busy} onClick={()=>askChange(u)} className="!text-[var(--app-danger)]">Desactivar</Button>}
        </article>)}
      </div>}
    </section>
    <AlertDialog open={Boolean(pending)} title={pending?.role ? '¿Cambiar rol de acceso?' : '¿Desactivar usuario?'}
      description={pending?.role ? `${pending.user.name} pasará a tener el rol ${roles[pending.role]}. Sus permisos de acceso cambiarán.` : `${pending?.user.name ?? ''} perderá el acceso al sistema. Se conservará su historial.`}
      destructive={!pending?.role} tone="info" confirmText={pending?.role ? 'Cambiar rol' : 'Desactivar'} loading={busy} error={error}
      onCancel={()=>{setPending(null);setError('');}} onConfirm={()=>void applyChange()}/>
  </div>;
}
