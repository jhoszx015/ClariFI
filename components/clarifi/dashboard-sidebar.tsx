'use client'

import { useLayoutEffect } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LazyMotion, domMax, m, useReducedMotion } from 'framer-motion'
import { ChevronDown, PanelLeft, PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useAiAssistant } from '@/components/clarifi/ai-assistant-context'
import type { SidebarNavGroupDef, SidebarNavItemDef } from '@/lib/nav/dashboard-sidebar-menu'
import { useSidebarPrefs } from '@/lib/nav/sidebar-prefs'
import { cn } from '@/lib/utils'

export function navItemIsActive(pathname: string, href: string) {
  if (href === '/dashboard') {
    return pathname === '/dashboard' || pathname === '/dashboard/'
  }
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Mesma mola da pílula das abas da Visão do mês. */
const PILL_SPRING = { type: 'spring', stiffness: 420, damping: 38 } as const

/**
 * O fundo do item ativo é uma pílula que desliza de um item para outro; os demais itens
 * só clareiam ao passar o mouse e afundam de leve ao clicar.
 */
const ITEM_CLASS = cn(
  'relative overflow-visible text-sidebar-foreground/80',
  'transition-[width,height,padding,background-color,color,transform] duration-150 ease-out',
  'hover:bg-sidebar-accent/55 hover:text-sidebar-foreground',
  'active:scale-[0.98] active:bg-sidebar-accent/70 motion-reduce:active:scale-100',
  'data-[active=true]:bg-transparent data-[active=true]:text-sidebar-foreground data-[active=true]:hover:bg-transparent',
)

function NavItem({
  item,
  active,
  iconMode,
  onNavigate,
}: {
  item: SidebarNavItemDef
  active: boolean
  iconMode: boolean
  onNavigate: () => void
}) {
  const reduced = useReducedMotion()
  const assistant = useAiAssistant()

  const icon = (
    <item.icon
      className={cn(
        'relative transition-colors',
        active
          ? 'text-ink'
          : 'text-sidebar-foreground/60 group-hover/menu-item:text-sidebar-foreground',
      )}
    />
  )
  // Nos ícones o nome sai da tela mas continua para leitores de tela (e a dica mostra ao passar o mouse).
  const label = <span className="relative group-data-[collapsible=icon]:sr-only">{item.title}</span>

  if (item.behavior === 'open-ai-assistant') {
    return (
      <SidebarMenuItem>
        <SidebarMenuButton
          type="button"
          isActive={assistant.open}
          tooltip={item.title}
          className={ITEM_CLASS}
          onClick={() => {
            onNavigate()
            assistant.setOpen(true)
          }}
        >
          {icon}
          {label}
        </SidebarMenuButton>
      </SidebarMenuItem>
    )
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton asChild isActive={active} tooltip={item.title} className={ITEM_CLASS}>
        <Link href={item.href} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
          {active ? (
            <m.span
              // Ids diferentes por modo: ao recolher o menu a pílula não "voa" de um tamanho para o outro.
              layoutId={iconMode ? 'sidebar-active-pill-icon' : 'sidebar-active-pill'}
              transition={reduced ? { duration: 0 } : PILL_SPRING}
              className="absolute inset-0 rounded-md bg-sidebar-accent"
              aria-hidden
            >
              <span className="absolute inset-y-2 left-0 w-[2px] rounded-full bg-ink" />
            </m.span>
          ) : null}
          {icon}
          {label}
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}

function NavGroup({
  group,
  first,
  pathname,
  iconMode,
  open,
  onOpenChange,
  onNavigate,
}: {
  group: SidebarNavGroupDef
  first: boolean
  pathname: string
  iconMode: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onNavigate: () => void
}) {
  // Só nos ícones não há títulos de grupo: tudo fica visível.
  const shown = iconMode || open
  const holdsCurrentPage = group.items.some((item) => navItemIsActive(pathname, item.href))

  return (
    <Collapsible open={shown} onOpenChange={onOpenChange} asChild>
      <SidebarGroup className="py-1">
        {first ? null : (
          <div
            aria-hidden
            className="mx-auto mb-1.5 hidden h-px w-5 bg-sidebar-border group-data-[collapsible=icon]:block"
          />
        )}
        <CollapsibleTrigger asChild>
          <SidebarGroupLabel
            asChild
            className={cn(
              'group/trigger flex h-7 cursor-pointer items-center gap-2 text-left',
              'font-mono text-[10.5px] font-normal uppercase tracking-[0.14em] text-muted-foreground',
              'transition-colors hover:bg-sidebar-accent/40 hover:text-sidebar-foreground',
              'group-data-[collapsible=icon]:hidden',
            )}
          >
            <button type="button">
              <span className="truncate">{group.title}</span>
              {!shown && holdsCurrentPage ? (
                <>
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-ink" />
                  <span className="sr-only">(página atual)</span>
                </>
              ) : null}
              <ChevronDown
                aria-hidden
                className="ml-auto size-3.5 shrink-0 opacity-60 transition-transform duration-200 group-hover/trigger:opacity-100 group-data-[state=closed]/trigger:-rotate-90 motion-reduce:transition-none"
              />
            </button>
          </SidebarGroupLabel>
        </CollapsibleTrigger>
        <CollapsibleContent className="sidebar-group-content">
          <SidebarGroupContent className="pt-0.5">
            <SidebarMenu className="gap-0.5">
              {group.items.map((item) => (
                <NavItem
                  key={item.href}
                  item={item}
                  active={navItemIsActive(pathname, item.href)}
                  iconMode={iconMode}
                  onNavigate={onNavigate}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </CollapsibleContent>
      </SidebarGroup>
    </Collapsible>
  )
}

/** Grupos do menu lateral: abrem e fecham, e o computador lembra como você deixou. */
export function SidebarNavGroups({ groups }: { groups: SidebarNavGroupDef[] }) {
  const pathname = usePathname()
  const { isMobile, setOpenMobile } = useSidebar()
  const { collapsed, closedGroups, setGroupOpen } = useSidebarPrefs()
  const iconMode = collapsed && !isMobile
  const onNavigate = () => {
    if (isMobile) setOpenMobile(false)
  }

  return (
    <LazyMotion features={domMax} strict>
      {groups.map((group, index) => (
        <NavGroup
          key={group.id}
          group={group}
          first={index === 0}
          pathname={pathname}
          iconMode={iconMode}
          open={!closedGroups.includes(group.id)}
          onOpenChange={(open) => {
            if (!iconMode) setGroupOpen(group.id, open)
          }}
          onNavigate={onNavigate}
        />
      ))}
    </LazyMotion>
  )
}

/** Recolhe o menu nos ícones (computador) ou abre a gaveta (celular). Atalho: Ctrl/⌘ + B. */
export function SidebarToggleButton() {
  const { isMobile, open, openMobile, toggleSidebar } = useSidebar()
  const label = isMobile ? 'Abrir menu' : open ? 'Recolher menu' : 'Expandir menu'
  const Icon = isMobile ? PanelLeft : open ? PanelLeftClose : PanelLeftOpen
  const shortcut =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘ B' : 'Ctrl B'

  const button = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-8 shrink-0 text-muted-foreground hover:text-foreground"
      onClick={toggleSidebar}
      aria-label={label}
      aria-expanded={isMobile ? openMobile : open}
      aria-keyshortcuts="Control+B Meta+B"
      data-tour="sidebar-toggle"
    >
      <Icon className="size-[18px]" />
    </Button>
  )

  if (isMobile) return button

  return (
    <Tooltip delayDuration={400}>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent side="bottom" align="start">
        {label}
        <kbd className="ml-2 font-mono text-[10px] opacity-70">{shortcut}</kbd>
      </TooltipContent>
    </Tooltip>
  )
}

/**
 * Ao trocar de página: fecha a gaveta do menu no celular e volta a área de conteúdo
 * para o topo (ela rola por dentro e mantinha a posição da página anterior).
 * Links com âncora (#secao) ficam com a rolagem do próprio Next.
 */
export function DashboardRouteEffects() {
  const pathname = usePathname()
  const { setOpenMobile } = useSidebar()

  useLayoutEffect(() => {
    setOpenMobile(false)
    if (window.location.hash) return
    const scroller = document.querySelector<HTMLElement>('[data-dashboard-scroll]')
    if (scroller) scroller.scrollTop = 0
  }, [pathname, setOpenMobile])

  return null
}
