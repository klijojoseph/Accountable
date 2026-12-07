/** The top-bar search: the request and the shape of its results. */
import { api } from "./api";

export interface SearchResult {
  id: number;
  name: string;
  /** The industry, the organization, or the stage, depending on the kind of record. */
  detail: string;
}

export interface SearchResults {
  organizations: SearchResult[];
  contacts: SearchResult[];
  deals: SearchResult[];
}

export function searchRecords(text: string): Promise<SearchResults> {
  return api.get<SearchResults>(`/api/search?q=${encodeURIComponent(text)}`);
}
