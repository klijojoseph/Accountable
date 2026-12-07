import { useState, type KeyboardEvent } from "react";
import { Link, useNavigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { searchRecords, type SearchResults } from "../search";

const GROUPS = [
  { key: "organizations", label: "Organizations", path: "organizations" },
  { key: "contacts", label: "Contacts", path: "contacts" },
  { key: "deals", label: "Deals", path: "deals" },
] as const;

interface Hit {
  path: string;
  id: number;
  name: string;
  detail: string;
  group: string;
}

/** Every result in the order it is shown, so the arrow keys can move through them. */
function hitsOf(data: SearchResults | undefined): Hit[] {
  if (!data) return [];
  return GROUPS.flatMap((group) =>
    data[group.key].map((result) => ({ ...result, path: group.path, group: group.label })),
  );
}

/** The search box in the top bar. Results appear as the person types, and the arrow keys and Enter move through them. */
export function TopSearch() {
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const query = text.trim();

  const { data } = useQuery({
    queryKey: ["search", query],
    queryFn: () => searchRecords(query),
    enabled: query !== "",
  });
  const hits = hitsOf(data);
  const activeIndex = Math.min(active, Math.max(hits.length - 1, 0));

  function open(hit: Hit) {
    setText("");
    navigate(`/${hit.path}/${hit.id}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setText("");
    } else if (hits.length > 0 && event.key === "ArrowDown") {
      event.preventDefault();
      setActive((activeIndex + 1) % hits.length);
    } else if (hits.length > 0 && event.key === "ArrowUp") {
      event.preventDefault();
      setActive((activeIndex - 1 + hits.length) % hits.length);
    } else if (hits.length > 0 && event.key === "Enter") {
      event.preventDefault();
      open(hits[activeIndex]);
    }
  }

  return (
    <div className="top-search" role="search">
      <input
        type="search"
        aria-label="Search"
        placeholder="Search"
        autoComplete="off"
        value={text}
        aria-controls={query ? "top-search-results" : undefined}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
      />
      {query ? (
        <div id="top-search-results" className="top-search-results">
          {data && hits.length === 0 ? <p className="top-search-empty">No matches for “{query}”</p> : null}
          {GROUPS.map((group) => {
            const groupHits = hits.filter((hit) => hit.group === group.label);
            if (groupHits.length === 0) return null;
            return (
              <section key={group.key} aria-label={group.label}>
                <h3>{group.label}</h3>
                <ul>
                  {groupHits.map((hit) => {
                    const index = hits.indexOf(hit);
                    return (
                      <li key={`${hit.path}-${hit.id}`}>
                        <Link
                          to={`/${hit.path}/${hit.id}`}
                          className={index === activeIndex ? "active" : undefined}
                          aria-current={index === activeIndex ? "true" : undefined}
                          onClick={() => setText("")}
                        >
                          <span className="top-search-name">{hit.name}</span>
                          {hit.detail ? <span className="top-search-detail">{hit.detail}</span> : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
