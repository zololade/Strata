import type { EnqueuePersist } from "../../persistence/writeQueue";
import type { Result } from "../../types/command";
import type { ItemInstance, ItemUpdate, NewItemInput, StoredType } from "../../types/Types";

type Payload = {
  itemId: string;
  onPersistSuccess?: () => void;
};

class Item {
  id: string;
  content: string;
  note: string;
  flag: null | string[];
  taskId: string;
  createdAt: number;
  lastModified: number;

  constructor(param: NewItemInput | ItemInstance) {
    this.id = "id" in param ? param.id : crypto.randomUUID();
    this.note = param.note ?? "";
    this.content = param.content;
    this.flag = param.flag;
    this.taskId = param.taskId;
    this.createdAt = "createdAt" in param ? param.createdAt : Date.now();
    this.lastModified = "lastModified" in param ? param.lastModified : 0;
  }
}

function createItem(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  payload: NewItemInput,
): Result {
  const item = new Item(payload);

  enqueuePersist({
    store: "items",
    action: "put",
    payload: item,
    onSuccess: () => {
      store.items.set(item.id, item);
    },
  });

  return { type: "createdItem", id: item.id };
}

function removeItem(store: StoredType, enqueuePersist: EnqueuePersist, payload: Payload): Result {
  const { itemId } = payload;

  enqueuePersist({
    store: "items",
    action: "delete",
    id: itemId,
    onSuccess: () => {
      store.items.delete(itemId);
      if (payload.onPersistSuccess) payload.onPersistSuccess();
    },
  });

  return { type: "removedItem", id: itemId };
}

function updateItem(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  itemId: string,
  payload: ItemUpdate,
): Result {
  //get the item then edit
  const item = store.items.get(itemId);
  if (!item) return { type: "notFound", entity: "item" };

  if (payload.content !== undefined) {
    item.content = payload.content;
  }

  if (payload.note !== undefined) {
    item.note = payload.note;
  }

  if (payload.flag !== undefined) {
    const flag = new Set(item.flag);
    if (flag.has(payload.flag)) {
      flag.delete(payload.flag);
    } else {
      flag.add(payload.flag);
    }
    item.flag = [...flag];
  }

  item.lastModified = Date.now();

  enqueuePersist({
    store: "items",
    action: "put",
    payload: item,
    onSuccess: () => {
      store.items.set(item.id, item);
      if (payload.onPersistSuccess) payload.onPersistSuccess();
    },
  });

  return { type: "updatedItem", id: itemId };
}

export type RemoveItemFn = typeof removeItem;

export { createItem, Item, removeItem, updateItem };
