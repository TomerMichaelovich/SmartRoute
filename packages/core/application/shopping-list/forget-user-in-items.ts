import type { ShoppingListItem } from "../../domain/entities/shopping-list";

/**
 * Account deletion: a shared list the deleted user took part in stays with
 * its other participants, but loses every trace of who that user was - who
 * added a line, and who checked it off (by id and by name). The check mark
 * itself stays; the list's state is the others' too.
 *
 * Returns null when no item mentions the user, so callers can skip the write.
 */
export function forgetUserInItems(items: ShoppingListItem[], userId: string): ShoppingListItem[] | null {
  let changed = false;
  const next = items.map((item) => {
    const addedByThem = item.addedByUserId === userId;
    const checkedByThem = item.checkedByUserId === userId;
    if (!addedByThem && !checkedByThem) return item;
    changed = true;
    const copy = { ...item };
    if (addedByThem) delete copy.addedByUserId;
    if (checkedByThem) {
      delete copy.checkedByUserId;
      delete copy.checkedByName;
    }
    return copy;
  });
  return changed ? next : null;
}
