/**
 * The admin's own "mapped" check marks on departments, to keep track of what's done. Admin-only:
 * kept apart from map nodes so they never reach route building or the app.
 */
export interface IMapMarkRepository {
  /** The store's marked departments, by node id. */
  findMarkedNodeIds(storeId: string): Promise<string[]>;
  mark(storeId: string, nodeIds: string[]): Promise<void>;
  unmark(storeId: string, nodeIds: string[]): Promise<void>;
  deleteByStore(storeId: string): Promise<void>;
}
