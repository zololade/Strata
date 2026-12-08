import type { EventBus } from "../lib/EventBus/EventBus";
import type { EnqueuePersist } from "../persistence/writeQueue";
import type { Command, Result } from "../types/command";
import type { StoredType } from "../types/Types";
import * as Item from "./Item/Item";
import * as Project from "./Project/Project";
import * as Task from "./Task/Task";

function createReducer(enqueuePersist: EnqueuePersist, appBus: EventBus) {
  return function reducer(store: StoredType, command: Command): Result {
    switch (command.type) {
      case "removeProject":
        return Project.removeProject(
          store,
          enqueuePersist,
          command.data,
          Task.removeTask,
          Item.removeItem,
        );
      case "removeTask":
        return Task.removeTask(store, enqueuePersist, command.data, Item.removeItem);
      case "removeItem":
        return Item.removeItem(store, enqueuePersist, command.data);
      case "createProject":
        return Project.createProject(store, enqueuePersist, appBus, command.data);
      case "createTask":
        return Task.createTask(store, enqueuePersist, appBus, command.data);
      case "createItem":
        return Item.createItem(store, enqueuePersist, command.data);
      case "updateProject":
        return Project.updateProject(
          store,
          enqueuePersist,
          appBus,
          command.projectId,
          command.data,
        );
      case "updateTask":
        return Task.updateTask(store, enqueuePersist, appBus, command.taskId, command.data);
      case "updateItem":
        return Item.updateItem(store, enqueuePersist, command.itemId, command.data);
      default:
        throw new Error(`Unhandled command type: ${(command as Command).type}`);
    }
  };
}

export { createReducer };
