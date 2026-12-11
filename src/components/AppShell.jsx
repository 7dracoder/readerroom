import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";

const NAV = [
  { to: "/wall", label: "Run the Gauntlet" },
  { to: "/", label: "Crowd" },
  { to: "/brand", label: "Ad" },
  { to: "/scoreboard", label: "Scoreboard" },
  { to: "/proof", label: "Proof" },
  { to: "/dashboard", label: "Earnings" },
];

export default function AppShell({ user, children }) {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-foreground bg-foreground text-background">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-3">
          <p className="font-heading text-xl font-bold">ReaderRoom</p>
          <nav className="flex flex-wrap items-center gap-4 text-sm">
            {NAV.map((n) => (
              <Link key={n.to} to={n.to} className="opacity-70 hover:opacity-100" activeProps={{ className: "opacity-100 underline underline-offset-4" }} activeOptions={{ exact: true }}>
                {n.label}
              </Link>
            ))}
            <button onClick={() => logout()} className="opacity-70 hover:opacity-100">Sign out</button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-5 py-8">
        {user?.role === "admin" ? children : <p className="border border-foreground bg-card p-6">ReaderRoom is for the publication's team only.</p>}
      </main>
    </div>
  );
}