import { NavLink, Outlet } from "react-router";
import { TopSearch } from "./TopSearch";
import { UserMenu } from "./UserMenu";

const NAV = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/organizations", label: "Organizations" },
  { to: "/contacts", label: "Contacts" },
  { to: "/deals", label: "Deals" },
  { to: "/pipeline", label: "Pipeline" },
];

export function Layout() {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          Accounta<span>ble</span>
        </div>
        <nav className="nav">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main">
        <header className="topbar">
          <TopSearch />
          <UserMenu />
        </header>
        <Outlet />
      </main>
    </div>
  );
}
