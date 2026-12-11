import { Link } from "@tanstack/react-router";
import { Armchair } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

const NAV = [
  { to: "/", label: "Run the Gauntlet" },
  { to: "/crowd", label: "Your crowd" },
  { to: "/brand", label: "Ad" },
  { to: "/scoreboard", label: "Scoreboard" },
  { to: "/proof", label: "Proof" },
  { to: "/dashboard", label: "Earnings" },
];

export default function AppShell({ user, children }) {
  const { logout } = useAuth();
  const initials = (user?.full_name || user?.email || "?").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return (
    <div className="min-h-screen bg-neutral-50 font-sans text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-8 gap-y-2 px-6 py-4">
          <Link to="/" className="flex items-center gap-2 text-lg font-semibold">
            <Armchair className="h-5 w-5" /> ReaderRoom
          </Link>
          <nav className="flex flex-wrap items-center gap-6">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="text-neutral-500 hover:text-neutral-900" activeProps={{ className: "font-semibold text-neutral-900" }} activeOptions={{ exact: true }}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <button onClick={() => logout()} className="text-sm text-neutral-500 hover:text-neutral-900">Sign out</button>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-100 text-sm font-semibold text-sky-700">{initials}</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1400px] px-6 py-8">
        {user?.role === "admin" ? children : <p className="rounded-2xl border border-neutral-200 bg-white p-6">ReaderRoom is for the publication's team only.</p>}
      </main>
    </div>
  );
}
