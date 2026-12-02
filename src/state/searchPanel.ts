import { createStore, useStore } from './store';

/**
 * Whether the location search is open over the map (Apple Maps style). The tab bar hides while
 * it is open; "Välj ort" in Närmast opens it from another tab.
 */
export const searchPanelStore = createStore<boolean>(false);

export function openSearchPanel(): void {
  searchPanelStore.set(true);
}

export function closeSearchPanel(): void {
  searchPanelStore.set(false);
}

export function useSearchPanelOpen(): boolean {
  return useStore(searchPanelStore);
}
