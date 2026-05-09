'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuthStore } from '@/store/auth';
import { useEffect, useState } from 'react';
import {
  Leaf, LayoutDashboard, MapPin, CreditCard, ShoppingCart,
  BarChart3, Bell, Users, BrainCircuit, LogOut, Settings,
  CloudUpload, Ruler, UserCog, Receipt, ClipboardCheck,
} from 'lucide-react';

const nav = [
  { href: '/dashboard',              label: 'Dashboard',    icon: LayoutDashboard },
  { href: '/dashboard/farms',        label: 'Farms',        icon: MapPin          },
  { href: '/dashboard/loans',        label: 'Loans',        icon: CreditCard      },
  { href: '/dashboard/marketplace',  label: 'Marketplace',  icon: ShoppingCart    },
  { href: '/dashboard/analytics',    label: 'Analytics',    icon: BarChart3       },
  { href: '/dashboard/alerts',       label: 'Alerts',       icon: Bell            },
  { href: '/dashboard/surveys',      label: 'Surveys',      icon: Ruler           },
  { href: '/dashboard/cooperatives', label: 'Cooperatives', icon: Users           },
  { href: '/dashboard/norm',         label: 'Norm AI',      icon: BrainCircuit    },
  { href: '/dashboard/billing',      label: 'Billing',      icon: Receipt         },
  { href: '/dashboard/approvals',    label: 'Approvals',    icon: ClipboardCheck  },
  { href: '/dashboard/sync',         label: 'Sync',         icon: CloudUpload     },
  { href: '/dashboard/users',        label: 'Users',        icon: UserCog         },
  { href: '/dashboard/settings',     label: 'Settings',     icon: Settings        },
];
import clsx from 'clsx';
import SyncStatusIndicator from '@/components/offline/SyncStatusIndicator';

export default function Sidebar() {
  const rawPathname    = usePathname();
  const { user, logout } = useAuthStore();

  // ── Hydration fix ─────────────────────────────────────────────────────────
  // usePathname() returns the layout segment ("/dashboard") on the server but
  // the real path on the client, causing active-link mismatch.
  // Suppress active styling until after first client render.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const pathname = mounted ? rawPathname : '';
  // ─────────────────────────────────────────────────────────────────────────

  return (
    <aside className="flex flex-col w-56 h-screen sticky top-0 border-r"
      style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border)' }}>

      {/* Logo */}
      <div className="flex items-center gap-2.5 px-4 py-4 border-b"
        style={{ borderColor: 'var(--border)' }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-light)' }}>
          <Leaf className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
        </div>
        <div>
          <div className="font-display font-semibold text-sm leading-tight"
            style={{ color: 'var(--text-primary)' }}>AgroVest</div>
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>Africa</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {nav.map(({ href, label, icon: Icon }) => {
          const active = mounted && (
            pathname === href ||
            (href !== '/dashboard' && pathname.startsWith(href))
          );
          return (
            <Link key={href} href={href}
              className={clsx(
                'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm',
                'transition-all duration-150 group',
                active ? 'text-white' : 'hover:text-[var(--text-primary)]'
              )}
              style={active
                ? { background: '#2d6e2d', color: 'white' }
                : { color: 'var(--text-muted)' }
              }>
              <Icon className={clsx(
                'w-4 h-4 flex-shrink-0',
                !active && 'group-hover:text-[var(--accent-green)]'
              )} />
              <span>{label}</span>
              {href === '/dashboard/alerts' && (
                <span className="ml-auto badge badge-red text-xs px-1.5 py-0.5">3</span>
              )}
              {href === '/dashboard/norm' && (
                <span className="ml-auto text-xs px-1.5 py-0.5 rounded font-mono"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--accent-green)', fontSize: '10px' }}>
                  AI
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Sync status */}
      <div className="px-3 pb-2">
        <SyncStatusIndicator />
      </div>

      {/* User */}
      <div className="p-3 border-t space-y-1" style={{ borderColor: 'var(--border)' }}>
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg"
          style={{ background: 'var(--bg-elevated)' }}>
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0"
            style={{ background: '#2d6e2d', color: 'white' }}>
            {user?.fullName?.charAt(0) || 'A'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-medium truncate" style={{ color: 'var(--text-primary)' }}>
              {user?.fullName || 'Admin'}
            </div>
            <div className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
              {user?.role || 'SuperAdmin'}
            </div>
          </div>
          <button onClick={logout} className="flex-shrink-0 hover:opacity-80"
            style={{ color: 'var(--text-muted)' }}>
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
