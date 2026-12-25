'use client';

import {useEffect,useId,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';
import Link from 'next/link';
import {usePathname,useRouter} from 'next/navigation';
import {Bell,ChevronDown,LogOut,Menu,PanelLeftClose,PanelLeftOpen,ScanLine,X} from 'lucide-react';
import ThemeSwitcher from './theme-switcher';
import AlertDialog from '@/components/ui/alert-dialog';
import {activeNavigationGroup,activeNavigationItem,dashboardItem,visibleNavigationGroups,type NavigationItem} from './navigation';

const sidebarKey='pos-sidebar-pinned',sidebarEvent='pos-sidebar-changed';
function subscribeSidebar(callback:()=>void){window.addEventListener('storage',callback);window.addEventListener(sidebarEvent,callback);return()=>{window.removeEventListener('storage',callback);window.removeEventListener(sidebarEvent,callback);};}
const readSidebar=()=>{try{return localStorage.getItem(sidebarKey)!=='no';}catch{return true;}};
const serverSidebar=()=>true;
type Summary={unread:number|null;role:string|null};
function useNotificationSummary(pathname:string){
  const [summary,setSummary]=useState<Summary>({unread:null,role:null});
  useEffect(()=>{
    if(pathname==='/login'||pathname==='/etiquetas-qr/imprimir')return;
    let disposed=false,controller:AbortController|null=null;
    async function load(){
      controller?.abort();controller=new AbortController();
      try{const r=await fetch('/api/notificaciones?summary=1',{cache:'no-store',signal:controller.signal}),data=await r.json();if(!disposed)setSummary({unread:r.ok&&typeof data.unread==='number'?data.unread:null,role:typeof data.role==='string'?data.role:null});}
      catch(e){if(!disposed&&!(e instanceof Error&&e.name==='AbortError'))setSummary(s=>({...s,unread:null}));}
    }
    void load();
    const refresh=()=>{if(document.visibilityState==='visible')void load();};
    const interval=window.setInterval(refresh,120000);
    window.addEventListener('pos-notifications-changed',refresh);document.addEventListener('visibilitychange',refresh);
    return()=>{disposed=true;controller?.abort();window.clearInterval(interval);window.removeEventListener('pos-notifications-changed',refresh);document.removeEventListener('visibilitychange',refresh);};
  },[pathname]);
  return summary;
}
type SidebarProps={pathname:string;expanded:boolean;mobile?:boolean;onClose:()=>void;onTogglePin:()=>void;pinned:boolean;role:string|null};
function Sidebar({pathname,expanded,mobile=false,onClose,onTogglePin,pinned,role}:SidebarProps){
  const id=useId();
  const activeItem=activeNavigationItem(pathname);
  const activeGroup=activeNavigationGroup(pathname);
  // One accordion group at a time. Navigating to a new route restores its group.
  const [selection,setSelection]=useState<{path:string;group:string|null}|null>(null);
  const openGroup=selection?.path===pathname?selection.group:activeGroup;
  const groups=visibleNavigationGroups(role);
  const focusStyle='focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-accent)]';
  const mainRow='relative flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm leading-tight transition-colors '+focusStyle;
  const tone=(active:boolean)=>active?'bg-[var(--app-accent-soft)] font-semibold text-[var(--app-accent)]':'text-[var(--app-sidebar-fg)] hover:bg-[var(--app-hover)] hover:text-[var(--app-accent)]';
  function renderLink(item:NavigationItem,child=false){
    const Icon=item.icon,active=activeItem?.href===item.href;
    return <Link key={item.href} href={item.href} prefetch={false} title={item.label} aria-label={item.label} aria-current={active?'page':undefined} onClick={onClose}
      className={(child?'relative flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm leading-tight '+focusStyle:mainRow)+' '+tone(active)}>
      {active&&<span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[var(--app-accent)]"/>}
      <Icon size={child?16:19} className="shrink-0" aria-hidden="true"/>
      {expanded&&<span className="min-w-0 flex-1 whitespace-normal break-words">{item.label}</span>}
    </Link>;
  }

  return <div className="flex h-full min-h-0 w-full flex-col bg-[var(--app-sidebar)] text-[var(--app-sidebar-fg)]">
    <Link href="/dashboard" onClick={onClose} aria-label="Ir al dashboard" title="POS Control" className="flex h-[68px] shrink-0 items-center gap-3 border-b border-[var(--app-border)] px-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e94c62] text-white"><ScanLine size={21}/></span>
      {expanded&&<span className="min-w-0 whitespace-nowrap"><span className="block text-base font-bold">POS Control</span><span className="block text-[11px] text-[var(--app-muted)]">Inventario</span></span>}
    </Link>
    <nav aria-label="Navegación principal" className="min-h-0 flex-1 space-y-1 overflow-y-auto overflow-x-hidden px-2 py-3 [scrollbar-width:thin]">
      {renderLink(dashboardItem)}
      {groups.map(group=>{
        const Icon=group.icon,active=activeGroup===group.id,open=expanded&&openGroup===group.id,subId=id+'-'+group.id;
        return <div key={group.id}>
          <button type="button" title={group.title} aria-label={group.title} aria-expanded={open} aria-controls={subId}
            onClick={()=>setSelection({path:pathname,group:open?null:group.id})}
            className={mainRow+' '+tone(active)}>
            {active&&<span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-[var(--app-accent)]"/>}
            <Icon size={19} className="shrink-0" aria-hidden="true"/>
            {expanded&&<><span className="min-w-0 flex-1 whitespace-normal break-words">{group.title}</span><ChevronDown size={15} aria-hidden="true" className={'shrink-0 transition-transform motion-reduce:transition-none '+(open?'rotate-180':'')}/></>}
          </button>
          <div id={subId} hidden={!open}>
            {open&&<div className="mb-1 ml-5 mt-1 space-y-0.5 border-l border-[var(--app-border)] pl-2">{group.items.map(item=>renderLink(item,true))}</div>}
          </div>
        </div>;
      })}
    </nav>
    <div className="shrink-0 border-t border-[var(--app-border)] p-2">
      {mobile?<button type="button" onClick={onClose} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 hover:bg-[var(--app-hover)]"><X size={19}/> Cerrar menú</button>:<button type="button" onClick={onTogglePin} aria-label={pinned?'Contraer menú':'Fijar menú abierto'} title={pinned?'Contraer menú':'Fijar menú abierto'} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-sm text-[var(--app-muted)] hover:bg-[var(--app-hover)]">{pinned?<PanelLeftClose size={19}/>:<PanelLeftOpen size={19}/>} {expanded&&<span className="whitespace-nowrap">{pinned?'Contraer menú':'Fijar menú abierto'}</span>}</button>}
    </div>
  </div>;
}
export default function AppShell({children}:{children:ReactNode}){
  const pathname=usePathname(),router=useRouter();
  const [mobilePath,setMobilePath]=useState<string|null>(null),mobileOpen=mobilePath===pathname;
  const pinned=useSyncExternalStore(subscribeSidebar,readSidebar,serverSidebar);
  const [hover,setHover]=useState(false),[focus,setFocus]=useState(false),[suppressPeek,setSuppressPeek]=useState(false);
  const [confirmLogout,setConfirmLogout]=useState(false),[loggingOut,setLoggingOut]=useState(false),[logoutError,setLogoutError]=useState('');
  const panelRef=useRef<HTMLElement>(null),summary=useNotificationSummary(pathname);
  useEffect(()=>{
    if(!mobileOpen)return;
    const previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null,oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';panelRef.current?.querySelector<HTMLElement>('a,button')?.focus();
    const handle=(e:KeyboardEvent)=>{if(e.key==='Escape')setMobilePath(null);if(e.key!=='Tab')return;const items=panelRef.current?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)');if(!items?.length)return;const first=items[0],last=items[items.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}};
    document.addEventListener('keydown',handle);
    return()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('keydown',handle);previousFocus?.focus();};
  },[mobileOpen]);
  function togglePin(){if(pinned){setSuppressPeek(true);setHover(false);setFocus(false);}else setSuppressPeek(false);try{localStorage.setItem(sidebarKey,pinned?'no':'yes');window.dispatchEvent(new Event(sidebarEvent));}catch{/* Storage can be disabled. */}}
  async function logout(){if(loggingOut)return;setLoggingOut(true);setLogoutError('');try{const r=await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'});if(!r.ok)throw Error('No se pudo cerrar sesión.');setConfirmLogout(false);setMobilePath(null);router.replace('/login');router.refresh();}catch(e){setLogoutError(e instanceof Error?e.message:'Error de conexión');}finally{setLoggingOut(false);}}
  if(pathname==='/login'||pathname==='/etiquetas-qr/imprimir')return <>{children}</>;
  const expanded=pinned||(!suppressPeek&&(hover||focus));
  const activeLabel=activeNavigationItem(pathname)?.label??'POS Control';
  return <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-fg)]">
    <aside aria-label="Menú principal" onPointerEnter={e=>{if(e.pointerType==='mouse'){setSuppressPeek(false);setHover(true);}}} onPointerLeave={()=>{setHover(false);setSuppressPeek(false);}} onFocusCapture={e=>{if(e.target.matches(':focus-visible')){setSuppressPeek(false);setFocus(true);}else setFocus(false);}} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setFocus(false);setSuppressPeek(false);}}}
      className={'fixed inset-y-0 left-0 z-40 hidden overflow-hidden border-r border-[var(--app-border)] transition-[width] duration-150 motion-reduce:transition-none lg:block '+(expanded?'w-[264px]':'w-[64px]')+(!pinned&&expanded?' shadow-2xl':'')}>
      <Sidebar pathname={pathname} expanded={expanded} pinned={pinned} role={summary.role} onClose={()=>{if(!pinned){setFocus(false);setHover(false);}}} onTogglePin={togglePin}/>
    </aside>
    {mobileOpen&&<div className="fixed inset-0 z-50 lg:hidden"><button type="button" tabIndex={-1} aria-label="Cerrar menú" className="absolute inset-0 bg-black/45" onClick={()=>setMobilePath(null)}/><aside ref={panelRef} aria-label="Menú móvil" className="absolute inset-y-0 left-0 w-[min(86vw,300px)] shadow-2xl"><Sidebar pathname={pathname} expanded mobile pinned={pinned} role={summary.role} onTogglePin={togglePin} onClose={()=>setMobilePath(null)}/></aside></div>}
    <div className={'min-w-0 transition-[padding-left] duration-150 motion-reduce:transition-none '+(pinned?'lg:pl-[264px]':'lg:pl-[64px]')}>
      <header className="sticky top-0 z-30 flex h-[64px] items-center gap-2 border-b border-[var(--app-border)] bg-[var(--app-surface)] px-3 sm:gap-3 sm:px-5">
        <button type="button" onClick={()=>setMobilePath(pathname)} aria-label="Abrir menú" aria-expanded={mobileOpen} className="app-icon-button app-mobile-menu"><Menu size={20}/></button>
        <button type="button" onClick={togglePin} aria-label={pinned?'Contraer menú':'Fijar menú abierto'} title={pinned?'Contraer menú':'Fijar menú abierto'} className="app-icon-button app-desktop-menu"><Menu size={20}/></button>
        <div className="min-w-0 flex-1"><p className="text-[10px] font-bold uppercase tracking-wide text-[var(--app-muted)]">POS Control</p><p className="truncate text-sm font-semibold">{activeLabel}</p></div>
        <Link href="/notificaciones" className="app-icon-button relative" title="Centro de notificaciones" aria-current={pathname==='/notificaciones'?'page':undefined} aria-label={'Notificaciones'+(summary.unread!==null?', '+summary.unread+' sin leer':'')}><Bell size={20}/>{!!summary.unread&&<span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full border-2 border-[var(--app-surface)] bg-[var(--app-accent)] px-1 text-[10px] font-bold leading-none text-[var(--app-accent-contrast)]">{summary.unread>99?'99+':summary.unread}</span>}</Link>
        <ThemeSwitcher/>
        <button type="button" title="Cerrar sesión" aria-label="Cerrar sesión" disabled={loggingOut} onClick={()=>{setLogoutError('');setConfirmLogout(true);}} className="app-icon-button hover:!text-[var(--app-danger)]"><LogOut size={19}/></button>
      </header>
      <AlertDialog open={confirmLogout} title="¿Cerrar sesión?" description="Tendrás que iniciar sesión nuevamente para acceder al inventario." confirmText="Cerrar sesión" tone="info" loading={loggingOut} error={logoutError} onCancel={()=>setConfirmLogout(false)} onConfirm={()=>void logout()}/>
      <div className="min-w-0">{children}</div>
    </div>
  </div>;
}
