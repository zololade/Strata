import type { EventBus } from "../../lib/EventBus/EventBus";
import type { EnqueuePersist } from "../../persistence/writeQueue";
import type { Result } from "../../types/command";
import type { NewTaskInput, StoredType, TaskInstance, TaskUpdate } from "../../types/Types";
import type { RemoveItemFn } from "../Item/Item";

type Payload = {
  taskId: string;
  onPersistSuccess?: () => void;
};

class Task {
  id: string;
  title: string;
  overview: string;
  flag: string[] | null;
  projectId: string;
  createdAt: number;
  lastModified: number;

  constructor(param: NewTaskInput | TaskInstance) {
    this.id = "id" in param ? param.id : crypto.randomUUID();
    this.title = param.title;
    this.overview = param.overview;
    this.flag = param.flag;
    this.projectId = param.projectId;
    this.createdAt = "createdAt" in param ? param.createdAt : Date.now();
    this.lastModified = "lastModified" in param ? param.lastModified : 0;
  }
}

function createTask(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  appBus: EventBus,
  payload: NewTaskInput,
): Result {
  const task = new Task(payload);

  enqueuePersist({
    store: "tasks",
    action: "put",
    payload: task,
    onSuccess: () => {
      store.tasks.set(task.id, task);
      appBus.publish("task:created", task.id);
    },
  });

  return {
    type: "createdTask",
    id: task.id,
  };
}

function removeTask(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  payload: Payload,
  removeItem: RemoveItemFn,
): Result {
  const { taskId } = payload;
  //clean up items
  enqueuePersist({
    store: "tasks",
    action: "delete",
    id: taskId,
    onSuccess: () => {
      store.tasks.delete(taskId);
      const items = [...store.items.values()].filter((val) => val.taskId === taskId);
      items.forEach((val) => removeItem(store, enqueuePersist, { itemId: val.id }));
      if (payload.onPersistSuccess) payload.onPersistSuccess();
    },
  });

  return { type: "removedTask", id: taskId };
}

function updateTask(
  store: StoredType,
  enqueuePersist: EnqueuePersist,
  appBus: EventBus,
  taskId: string,
  payload: TaskUpdate,
): Result {
  //get the task then edit
  const task = store.tasks.get(taskId);
  if (!task) return { type: "notFound", entity: "task" };

  if (payload.title !== undefined) {
    task.title = payload.title;
  }

  if (payload.overview !== undefined) {
    task.overview = payload.overview;
  }

  if (payload.flag !== undefined) {
    const flag = new Set(task.flag);
    if (flag.has(payload.flag)) {
      flag.delete(payload.flag);
    } else {
      flag.add(payload.flag);
    }
    task.flag = [...flag];
  }

  task.lastModified = Date.now();

  enqueuePersist({
    store: "tasks",
    action: "put",
    payload: task,
    onSuccess: () => {
      store.tasks.set(task.id, task);
      appBus.publish("task:updated", task.id);
      if (payload.onPersistSuccess) payload.onPersistSuccess();
    },
  });

  return { type: "updatedTask", id: taskId };
}

export type RemoveTaskFn = typeof removeTask;

export { createTask, removeTask, Task, updateTask };
