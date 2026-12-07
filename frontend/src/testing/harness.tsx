import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";
import { App } from "../App";

export interface ApiRequest {
  method: string;
  url: string;
  body: unknown;
}

/**
 * Answers the app's API calls from `routes`, keyed by "METHOD /path" or "METHOD /path?query".
 * A value is sent as JSON with status 200, `null` gives 204 No Content, and a Response is sent as it is.
 * A call with no entry answers 404, so a missing mock shows up as a failing test.
 */
export function mockApi(givenRoutes: Record<string, unknown>): ApiRequest[] {
  // The user menu asks who is signed in, so every test answers that unless it says otherwise.
  const routes: Record<string, unknown> = { "GET /api/me": { email: "dana@example.com" }, ...givenRoutes };
  const requests: ApiRequest[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, "http://localhost");
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
      requests.push({ method, url: `${url.pathname}${url.search}`, body });

      const key = [`${method} ${url.pathname}${url.search}`, `${method} ${url.pathname}`].find((k) => k in routes);
      if (key === undefined) {
        return Response.json(
          { error: { code: "not_found", message: `No mock for ${method} ${url.pathname}` } },
          { status: 404 },
        );
      }
      const reply = routes[key];
      if (reply instanceof Response) return reply;
      if (reply === null) return new Response(null, { status: 204 });
      return Response.json(reply);
    }),
  );
  return requests;
}

/** A Response with a JSON error body, for a reply that should fail. */
export function apiError(status: number, code: string, message: string, fields: Record<string, string> = {}) {
  return Response.json({ error: { code, message, fields } }, { status });
}

/** Renders the whole app at `path`, with its own query cache so tests do not share data. */
export function renderApp(path = "/") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}
