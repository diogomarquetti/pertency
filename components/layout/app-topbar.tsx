"use client";

import { useTransition } from "react";
import Link from "next/link";
import { ChevronRight, HelpCircle, LogOut, Menu, User } from "lucide-react";

import { cn, getInitials } from "@/lib/utils";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificacoesMenu } from "@/components/layout/notificacoes-menu";
import { PageActionButtons } from "@/components/layout/page-action-buttons";
import { usePageActions } from "@/components/layout/page-actions-context";
import { usePageBreadcrumb, usePageTitle } from "@/components/layout/page-title-context";
import { logout } from "@/app/(app)/actions";
import type { AreaApp } from "@/components/layout/nav-items";
import type { NotificacoesDoUsuario } from "@/lib/notificacoes";

export function AppTopbar({
  area,
  userName,
  userEmail,
  notificacoes,
  onMenuClick,
}: {
  area: AreaApp;
  userName: string;
  userEmail: string;
  /** Só o app das escolas tem sino. */
  notificacoes: NotificacoesDoUsuario | null;
  onMenuClick: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const title = usePageTitle();
  const breadcrumb = usePageBreadcrumb();
  const actions = usePageActions();
  const initials = getInitials(userName || userEmail);

  return (
    <header className="flex h-[var(--topbar-h)] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-2 md:gap-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={onMenuClick}
          className="text-ink md:hidden"
          aria-label="Abrir menu"
        >
          <Menu size={22} strokeWidth={2} aria-hidden="true" />
        </button>

        <div className="min-w-0">
          {breadcrumb.length > 0 ? (
            <h1 className="flex min-w-0 items-center gap-2 text-[19px] leading-[1.2] font-bold">
              {/* No mobile só o item atual aparece — os anteriores (navegação
                  de volta) ficam acessíveis pelo menu lateral. */}
              {breadcrumb.map((item, index) => {
                const isLast = index === breadcrumb.length - 1;
                return (
                  <span
                    key={index}
                    className={cn(
                      "items-center gap-2",
                      isLast ? "flex min-w-0" : "hidden shrink-0 md:flex",
                    )}
                  >
                    {index > 0 && (
                      <ChevronRight
                        className="hidden shrink-0 text-[#A7B1BE] md:block"
                        size={14}
                        strokeWidth={2}
                        aria-hidden="true"
                      />
                    )}
                    {item.href && !isLast ? (
                      <Link href={item.href} className="text-muted hover:text-ink">
                        {item.label}
                      </Link>
                    ) : (
                      <span className="truncate text-ink">{item.label}</span>
                    )}
                  </span>
                );
              })}
            </h1>
          ) : (
            title && <h1 className="truncate text-[19px] leading-[1.2] font-bold text-ink">{title}</h1>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {/* Banco de desenvolvimento (docs/ambientes.md); nunca aparece no piloto. */}
        {process.env.NEXT_PUBLIC_SELO_DEV === "1" && <Badge variant="warning">DEV</Badge>}

        {actions && <PageActionButtons actions={actions} className="hidden md:flex" />}

        {notificacoes && <NotificacoesMenu inicial={notificacoes} />}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="rounded-full outline-none transition-[box-shadow] duration-base ease-standard hover:shadow-[0_0_0_var(--focus-ring-inner)_var(--brand-tint)] focus-visible:shadow-[0_0_0_var(--focus-ring-inner)_var(--brand-tint),0_0_0_var(--focus-ring-outer)_var(--brand)]"
              aria-label="Menu do usuário"
            >
              <Avatar size="md">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel className="flex flex-col gap-0.5 py-2">
              {userName && <span className="text-[14.5px] font-semibold text-ink">{userName}</span>}
              <span className="text-[12.5px] text-muted">{userEmail}</span>
            </DropdownMenuLabel>
            {/* Minha conta só existe no app das escolas (é o perfil em `usuarios`). */}
            {area === "escola" && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link href="/minha-conta">
                    <User size={16} strokeWidth={2} aria-hidden="true" />
                    Minha conta
                  </Link>
                </DropdownMenuItem>
              </>
            )}
            <DropdownMenuSeparator />
            {/* Sem destino definido ainda — item mantido desabilitado até termos
                central de ajuda/documentação/e-mail de suporte pra apontar. */}
            <DropdownMenuItem disabled>
              <HelpCircle size={16} strokeWidth={2} aria-hidden="true" />
              Ajuda
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="danger"
              disabled={isPending}
              onSelect={() => startTransition(() => logout())}
            >
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

    </header>
  );
}
